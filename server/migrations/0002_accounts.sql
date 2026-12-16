-- Cuentas y spots privados. Se ejecuta una sola vez, en el editor SQL de Supabase, después de 0001.
begin;

-- Fuera de "public": Supabase no publica este esquema en su propia API.
create schema private;

-- Solo el identificador de Supabase y la declaración de edad. El email y el nombre no se copian.
create table private.accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  over16_at timestamptz not null default now()
);

create table private.user_spots (
  owner_id uuid not null references private.accounts (id) on delete cascade,
  id uuid not null,
  name text not null check (btrim(name) <> '' and char_length(name) <= 100),
  city text not null check (char_length(city) <= 100),
  country text not null check (char_length(country) <= 100),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng >= -180 and lng < 180),
  type text not null check (type in ('plaza', 'street', 'skatepark', 'bowl', 'diy')),
  status text not null check (status in ('active', 'modified', 'gone')),
  description text not null check (char_length(description) <= 2000),
  obstacles text[] not null default '{}' check (
    array_position(obstacles, null) is null and
    obstacles <@ array['ledge', 'stairs', 'rail', 'hubba', 'bank', 'manual-pad', 'gap', 'ramp', 'bowl']
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Con el dueño en la clave, usar el identificador de otra persona no toca ni revela su spot.
  primary key (owner_id, id)
);

-- Estas funciones actúan con los permisos de quien las crea. Así la API puede borrar un usuario sin
-- tener acceso a la tabla de usuarios ni guardar la clave de administrador de Supabase.
create function private.delete_user(user_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = user_id
$$;

-- Quien entró con Google y no terminó de crear la cuenta en 24 horas.
create function private.delete_unfinished_users() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users u
  where u.created_at < now() - interval '24 hours'
    and not exists (select from private.accounts a where a.id = u.id)
$$;

revoke execute on function private.delete_user(uuid), private.delete_unfinished_users() from public;

-- Nace sin poder entrar: se le da contraseña aparte (docs/accounts.md).
create role api_accounts nologin;
grant usage on schema private to api_accounts;
grant select, insert on private.accounts to api_accounts;
grant select, insert, update, delete on private.user_spots to api_accounts;
grant execute on function private.delete_user(uuid), private.delete_unfinished_users() to api_accounts;

-- Segunda barrera: aunque otro usuario recibiera permisos por error, no vería ninguna fila.
alter table private.accounts enable row level security;
alter table private.user_spots enable row level security;
create policy "api_accounts gestiona las cuentas" on private.accounts to api_accounts using (true) with check (true);
create policy "api_accounts gestiona los spots" on private.user_spots to api_accounts using (true) with check (true);

commit;
