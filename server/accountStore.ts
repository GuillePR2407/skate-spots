import type { Spot, SpotDraft } from '../src/spots/types'
import type { Query } from './spotStore'

export const MAX_SPOTS = 500

/** `null` significa que ese usuario no ha creado la cuenta. */
export interface AccountStore {
  find(user: string): Promise<{ admin: boolean } | null>
  /** Devuelve false si el usuario ya no existe en Supabase. */
  create(user: string): Promise<boolean>
  remove(user: string): Promise<void>
  list(user: string): Promise<Spot[] | null>
  /** `locked`: está en revisión o ya publicado. */
  save(user: string, id: string, draft: SpotDraft): Promise<Spot | 'limit' | 'locked' | null>
  removeSpot(user: string, id: string): Promise<boolean>
  removeUnfinished(): Promise<void>
}

export const SPOT_FIELDS = `'id', id, 'name', name, 'city', city, 'country', country, 'lat', lat, 'lng', lng,
  'type', type, 'status', status, 'description', description, 'obstacles', obstacles,
  'source', 'user', 'createdAt', created_at`

/** El spot con el estado de su propuesta, si la tiene. La tabla tiene que llamarse "mine" en la consulta. */
const SPOT = `json_strip_nulls(json_build_object(${SPOT_FIELDS}, 'proposal', (
  select json_build_object('state', p.state, 'reason', p.reason, 'note', nullif(p.note, ''), 'publicId', p.public_id)
  from private.proposals p where p.owner_id = mine.owner_id and p.spot_id = mine.id)))`

const LOCKED = `select from private.proposals where owner_id = $1::uuid and spot_id = $2::uuid and state <> 'rejected'`

const isMissingReference = (error: unknown) => (error as { code?: unknown } | null)?.code === '23503'

/** Todas las consultas de spots filtran por dueño: es lo que separa unas cuentas de otras. */
export function createAccountStore(query: Query): AccountStore {
  return {
    async find(user) {
      const [account] = await query('select is_admin as admin from private.accounts where id = $1', [user])
      return account ? { admin: account.admin === true } : null
    },
    async create(user) {
      try {
        await query('insert into private.accounts (id) values ($1) on conflict (id) do nothing', [user])
        return true
      } catch (error) {
        if (isMissingReference(error)) return false
        throw error
      }
    },
    remove: async (user) => void (await query('select private.delete_user($1)', [user])),
    async list(user) {
      const [account] = await query(
        `select coalesce((
           select json_agg(${SPOT} order by created_at, id) from private.user_spots mine where owner_id = $1
         ), '[]') as spots from private.accounts where id = $1`,
        [user],
      )
      return account ? (account.spots as Spot[]) : null
    },
    async save(user, id, d) {
      try {
        const [row] = await query(
          `insert into private.user_spots as mine
             (owner_id, id, name, city, country, lat, lng, type, status, description, obstacles)
           select $1::uuid, $2::uuid, $3::text, $4::text, $5::text, $6::double precision, $7::double precision,
             $8::text, $9::text, $10::text, array(select json_array_elements_text($11::text::json))
           where not exists (${LOCKED}) and (
             exists (select from private.user_spots where owner_id = $1::uuid and id = $2::uuid)
             or (select count(*) from private.user_spots where owner_id = $1::uuid) < ${MAX_SPOTS})
           on conflict (owner_id, id) do update set
             name = excluded.name, city = excluded.city, country = excluded.country,
             lat = excluded.lat, lng = excluded.lng, type = excluded.type, status = excluded.status,
             description = excluded.description, obstacles = excluded.obstacles, updated_at = now()
           returning ${SPOT} as spot`,
          [user, id, d.name, d.city, d.country, d.lat, d.lng, d.type, d.status, d.description, JSON.stringify(d.obstacles)],
        )
        if (row) return row.spot as Spot
        const [state] = await query(`select exists (${LOCKED}) as locked`, [user, id])
        return state.locked ? 'locked' : 'limit'
      } catch (error) {
        if (isMissingReference(error)) return null
        throw error
      }
    },
    removeSpot: async (user, id) =>
      (await query('delete from private.user_spots where owner_id = $1 and id = $2 returning id', [user, id])).length > 0,
    removeUnfinished: async () => void (await query('select private.delete_unfinished_users()', [])),
  }
}
