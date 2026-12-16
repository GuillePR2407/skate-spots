-- Catálogo de spots. Se ejecuta una sola vez, en el editor SQL de Supabase.
begin;

-- Supabase instala las extensiones en este esquema.
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

create table public.spots (
  id text primary key check (id <> ''),
  name text not null check (btrim(name) <> ''),
  city text not null,
  country text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng >= -180 and lng < 180),
  type text not null check (type in ('plaza', 'street', 'skatepark', 'bowl', 'diy')),
  status text not null check (status in ('active', 'modified', 'gone')),
  description text not null,
  obstacles text[] not null default '{}' check (
    array_position(obstacles, null) is null and
    obstacles <@ array['ledge', 'stairs', 'rail', 'hubba', 'bank', 'manual-pad', 'gap', 'ramp', 'bowl']
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  location extensions.geography(point, 4326) not null generated always as (
    extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
  ) stored
);

create index spots_location on public.spots using gist (location);

-- El usuario de la API solo puede leer. Nace sin poder entrar: se le da contraseña aparte (docs/api.md).
create role api_reader nologin;
grant usage on schema public, extensions to api_reader;
grant select on public.spots to api_reader;

-- Supabase publica las tablas de "public" en su propia API. Con la seguridad por filas, solo
-- api_reader ve datos.
alter table public.spots enable row level security;
create policy "api_reader lee el catálogo" on public.spots for select to api_reader using (true);

commit;
