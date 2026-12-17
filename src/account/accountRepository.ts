import { toDraft, validateDraft } from '../spots/logic'
import type { SpotRepository } from '../spots/repository'
import type { Spot, SpotDraft } from '../spots/types'
import { UserError } from '../userError'

/** Los spots privados que guarda el servidor. */
export interface AccountSpots {
  list(): Promise<Spot[]>
  /** Crea el spot o reemplaza el que tenga ese identificador. */
  save(id: string, draft: SpotDraft): Promise<Spot>
  remove(id: string): Promise<void>
  /** Lo envía a revisión para el mapa público. */
  propose(id: string): Promise<void>
  withdraw(id: string): Promise<void>
}

const UNAVAILABLE = "We couldn't load the spots in your account. Reload the page to try again."

const mark = (spot: Spot): Spot => ({ ...spot, inAccount: true })

/** Suma los spots de la cuenta a los del navegador. Los nuevos van siempre a la cuenta. */
export function createAccountRepository(local: SpotRepository, account: AccountSpots): SpotRepository {
  const inAccount = new Set<string>()
  let failed: { content: string; id: string } | undefined

  return {
    async list() {
      const [own, rest] = await Promise.all([account.list().catch(() => null), local.list()])
      if (!own) return { ...rest, warning: rest.warning ?? UNAVAILABLE }
      inAccount.clear()
      for (const { id } of own) inAccount.add(id)
      // Una importación cortada puede dejar un spot en los dos sitios: manda el de la cuenta.
      const others = rest.spots.filter(({ id }) => !inAccount.has(id))
      const isCurated = ({ source }: Spot) => source === 'curated'
      // Al aprobarse hay dos copias. Se ve la privada hasta que la pública llega al catálogo.
      const isPublished = ({ proposal }: Spot) =>
        proposal?.state === 'approved' && others.some((spot) => isCurated(spot) && spot.id === proposal.publicId)
      return {
        ...rest,
        spots: [...others.filter(isCurated), ...own.filter((spot) => !isPublished(spot)).map(mark), ...others.filter((spot) => !isCurated(spot))],
      }
    },
    async create(draft) {
      // Si la respuesta se perdió, el spot puede estar ya guardado: al reintentar se usa el mismo id.
      const content = JSON.stringify(draft)
      const id = failed?.content === content ? failed.id : crypto.randomUUID()
      failed = { content, id }
      const spot = await account.save(id, draft)
      failed = undefined
      inAccount.add(id)
      return mark(spot)
    },
    async update(id, draft) {
      return inAccount.has(id) ? mark(await account.save(id, draft)) : local.update(id, draft)
    },
    async remove(id) {
      if (!inAccount.has(id)) return local.remove(id)
      await account.remove(id)
      inAccount.delete(id)
      // Puede quedar una copia de una importación cortada. Lo normal es que no exista.
      await local.remove(id).catch(() => {})
    },
  }
}

/**
 * Pasa spots del navegador a la cuenta. Cada uno se quita del navegador solo cuando el servidor
 * confirma que lo ha guardado. `error` explica por qué ha quedado alguno sin pasar.
 */
export async function importSpots(
  spots: readonly Spot[],
  local: SpotRepository,
  account: AccountSpots,
): Promise<{ added: number; error?: unknown }> {
  let added = 0
  let error: unknown
  for (const spot of spots) {
    const result = validateDraft(toDraft(spot))
    if (!result.ok) {
      error = new UserError('Some spots have texts that are too long. Edit them and try again.')
      continue
    }
    try {
      await account.save(spot.id, result.draft)
    } catch (cause) {
      // Sin conexión, sin sesión o con la cuenta llena, los siguientes fallarían igual.
      return { added, error: cause }
    }
    added += 1
    // Si el navegador no deja borrarlo, la lista ya muestra solo el de la cuenta.
    await local.remove(spot.id).catch(() => {})
  }
  return error === undefined ? { added } : { added, error }
}
