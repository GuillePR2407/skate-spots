import { PGlite } from '@electric-sql/pglite'
import { postgis } from '@electric-sql/pglite-postgis'
import spots from './migrations/0001_spots.sql?raw'
import accounts from './migrations/0002_accounts.sql?raw'
import proposals from './migrations/0003_proposals.sql?raw'
import seed from './seed.sql?raw'
import type { Query } from './spotStore'

/** Lo mínimo de Supabase que usan las migraciones. */
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, created_at timestamptz not null default now());
  alter default privileges in schema public grant all on tables to anon, authenticated;
`

/** PostgreSQL con PostGIS en memoria, con el mismo SQL que se ejecuta en producción. */
export async function openTestDb() {
  const db = await PGlite.create({ extensions: { postgis } })
  await db.exec(SUPABASE)
  await db.exec(spots)
  await db.exec(accounts)
  await db.exec(proposals)
  await db.exec(seed)
  const query: Query = async (text, params) => (await db.query<Record<string, unknown>>(text, params)).rows
  return { db, query }
}
