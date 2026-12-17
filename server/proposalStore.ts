import { missingForProposal } from '../src/spots/logic'
import type { Spot, SpotDraft } from '../src/spots/types'
import { SPOT_FIELDS } from './accountStore'
import type { Rejection } from './readBody'
import type { Query } from './spotStore'

/** Propuestas en revisión a la vez por cuenta. */
export const MAX_PENDING = 10

export interface PendingProposal {
  id: string
  createdAt: string
  spot: Spot
}

export interface ProposalStore {
  /** `approved` significa que el spot ya está en el mapa. Repetir un envío en revisión no cambia nada. */
  submit(user: string, spot: string): Promise<'pending' | 'missing' | 'incomplete' | 'limit' | 'approved'>
  /** Devuelve false si no estaba en revisión. */
  withdraw(user: string, spot: string): Promise<boolean>
  isAdmin(user: string): Promise<boolean>
  /** De la más antigua a la más nueva, sin decir de quién son. */
  listPending(): Promise<PendingProposal[]>
  /** Devuelve el identificador público, o null si ya no está en revisión. */
  approve(admin: string, proposal: string, draft: SpotDraft): Promise<string | null>
  reject(admin: string, proposal: string, rejection: Rejection): Promise<boolean>
  /** Quita del mapa un spot propuesto. Los del catálogo propio no se pueden retirar así. */
  retire(admin: string, publicId: string, rejection: Rejection): Promise<boolean>
}

export function createProposalStore(query: Query): ProposalStore {
  return {
    async submit(user, spot) {
      const [row] = await query(
        `select json_build_object(${SPOT_FIELDS}) as spot,
           (select state from private.proposals p where p.owner_id = mine.owner_id and p.spot_id = mine.id) as state
         from private.user_spots mine where owner_id = $1 and id = $2`,
        [user, spot],
      )
      if (!row) return 'missing'
      if (row.state === 'pending' || row.state === 'approved') return row.state
      if (missingForProposal(row.spot as Spot).length > 0) return 'incomplete'
      // Al reenviar cambia el identificador: una pantalla de revisión antigua no decide sobre lo nuevo.
      const sent = await query(
        `insert into private.proposals as p (owner_id, spot_id)
         select $1::uuid, $2::uuid
         where (select count(*) from private.proposals where owner_id = $1::uuid and state = 'pending') < ${MAX_PENDING}
         on conflict (owner_id, spot_id) do update set
           id = gen_random_uuid(), state = 'pending', reason = null, note = '', created_at = now(), resolved_at = null
           where p.state = 'rejected'
         returning id`,
        [user, spot],
      )
      if (sent.length > 0) return 'pending'
      // Sin filas: se ha llegado al límite o se ha enviado a la vez desde otro sitio.
      const [other] = await query(
        "select 1 from private.proposals where owner_id = $1 and spot_id = $2 and state = 'pending'",
        [user, spot],
      )
      return other ? 'pending' : 'limit'
    },
    withdraw: async (user, spot) =>
      (
        await query(
          "delete from private.proposals where owner_id = $1 and spot_id = $2 and state = 'pending' returning id",
          [user, spot],
        )
      ).length > 0,
    isAdmin: async (user) =>
      (await query('select id from private.accounts where id = $1 and is_admin', [user])).length > 0,
    async listPending() {
      const rows = await query(
        `select json_build_object('id', p.id, 'createdAt', p.created_at, 'spot', (
           select json_build_object(${SPOT_FIELDS}) from private.user_spots mine
           where mine.owner_id = p.owner_id and mine.id = p.spot_id
         )) as proposal
         from private.proposals p where p.state = 'pending' order by p.created_at, p.id`,
        [],
      )
      return rows.map(({ proposal }) => proposal as PendingProposal)
    },
    async approve(admin, proposal, d) {
      const [row] = await query(
        `select private.approve_proposal($1::uuid, $2::uuid, $3::text, $4::text, $5::text, $6::double precision,
           $7::double precision, $8::text, $9::text, $10::text,
           array(select json_array_elements_text($11::text::json))) as id`,
        [admin, proposal, d.name, d.city, d.country, d.lat, d.lng, d.type, d.status, d.description, JSON.stringify(d.obstacles)],
      )
      return row.id as string | null
    },
    async reject(admin, proposal, { reason, note }) {
      const [row] = await query('select private.reject_proposal($1, $2, $3, $4) as done', [admin, proposal, reason, note])
      return row.done as boolean
    },
    async retire(admin, publicId, { reason, note }) {
      const [row] = await query('select private.retire_spot($1, $2, $3, $4) as done', [admin, publicId, reason, note])
      return row.done as boolean
    },
  }
}
