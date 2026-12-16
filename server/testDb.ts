import { PGlite } from '@electric-sql/pglite'
import { postgis } from '@electric-sql/pglite-postgis'
import schema from './migrations/0001_spots.sql?raw'
import seed from './seed.sql?raw'
import type { Query } from './spotStore'

/** PostgreSQL con PostGIS en memoria, con el mismo SQL que se ejecuta en producción. */
export async function openTestDb() {
  const db = await PGlite.create({ extensions: { postgis } })
  await db.exec(schema)
  await db.exec(seed)
  const query: Query = async (text, params) => (await db.query<Record<string, unknown>>(text, params)).rows
  return { db, query }
}
