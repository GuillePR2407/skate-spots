import { PGlite } from '@electric-sql/pglite'
import { postgis } from '@electric-sql/pglite-postgis'
import spots from './migrations/0001_spots.sql?raw'
import accounts from './migrations/0002_accounts.sql?raw'
import proposals from './migrations/0003_proposals.sql?raw'
import photos from './migrations/0004_photos.sql?raw'
import seed from './seed.sql?raw'
import type { Query } from './spotStore'

/** Lo mínimo de Supabase que usan las migraciones. */
const SUPABASE = `
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, created_at timestamptz not null default now());
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema auth, storage to authenticated;
  grant all on storage.objects to authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`

/** PostgreSQL con PostGIS en memoria, con el mismo SQL que se ejecuta en producción. */
export async function openTestDb() {
  const db = await PGlite.create({ extensions: { postgis } })
  await db.exec(SUPABASE)
  await db.exec(spots)
  await db.exec(accounts)
  await db.exec(proposals)
  await db.exec(photos)
  await db.exec(seed)
  const query: Query = async (text, params) => (await db.query<Record<string, unknown>>(text, params)).rows
  return { db, query }
}
