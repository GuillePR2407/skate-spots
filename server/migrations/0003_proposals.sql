-- Proponer y aprobar spots. Se ejecuta una sola vez, en el editor SQL de Supabase, después de 0002.
begin;

-- De dónde sale cada spot público. La carga del catálogo (seed.sql) solo toca los "curated".
alter table public.spots
  add column origin text not null default 'curated' check (origin in ('curated', 'proposal'));

-- Solo se cambia desde el editor SQL (docs/accounts.md). La API puede crear cuentas, pero no elegir esto.
alter table private.accounts add column is_admin boolean not null default false;
revoke insert on private.accounts from api_accounts;
grant insert (id) on private.accounts to api_accounts;

create table private.proposals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  spot_id uuid not null,
  state text not null default 'pending' check (state in ('pending', 'approved', 'rejected')),
  reason text check (reason in ('duplicate', 'private-property', 'unsafe', 'not-enough-detail', 'diy-crew', 'other')),
  note text not null default '' check (char_length(note) <= 500),
  -- Sin referencia a public.spots: al retirar un spot, retire_spot() actualiza las dos tablas.
  public_id text unique,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (owner_id, spot_id),
  foreign key (owner_id, spot_id) references private.user_spots (owner_id, id) on delete cascade,
  check ((state = 'rejected') = (reason is not null)),
  check ((state = 'approved') = (public_id is not null))
);

-- Las decisiones pasan por estas funciones, que actúan con los permisos de quien las crea. Así la API
-- no puede escribir en el catálogo por su cuenta, y solo decide quien es administrador.
create function private.is_admin(user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from private.accounts where id = user_id and is_admin)
$$;

-- Devuelve el identificador público, o null si la propuesta ya no está en revisión.
create function private.approve_proposal(
  admin_id uuid, proposal_id uuid, name text, city text, country text, lat double precision, lng double precision,
  type text, status text, description text, obstacles text[]
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  new_id text;
begin
  -- Quien llega segundo espera a que termine el primero y ya no la encuentra en revisión.
  update private.proposals p
    set state = 'approved', public_id = gen_random_uuid()::text, resolved_at = now()
    where p.id = proposal_id and p.state = 'pending' and private.is_admin(admin_id)
    returning p.public_id into new_id;
  if new_id is not null then
    insert into public.spots (id, name, city, country, lat, lng, type, status, description, obstacles, origin)
    values (new_id, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'proposal');
  end if;
  return new_id;
end
$$;

create function private.reject_proposal(admin_id uuid, proposal_id uuid, why text, explanation text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.proposals p
    set state = 'rejected', reason = why, note = explanation, resolved_at = now()
    where p.id = proposal_id and p.state = 'pending' and private.is_admin(admin_id);
  return found;
end
$$;

-- El spot vuelve a ser solo de quien lo propuso, si conserva la cuenta.
create function private.retire_spot(admin_id uuid, spot text, why text, explanation text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.spots s where s.id = spot and s.origin = 'proposal' and private.is_admin(admin_id);
  if not found then
    return false;
  end if;
  update private.proposals p
    set state = 'rejected', reason = why, note = explanation, public_id = null, resolved_at = now()
    where p.public_id = spot;
  return true;
end
$$;

revoke execute on all functions in schema private from public;
grant execute on function
  private.approve_proposal(uuid, uuid, text, text, text, double precision, double precision, text, text, text, text[]),
  private.reject_proposal(uuid, uuid, text, text),
  private.retire_spot(uuid, text, text, text)
to api_accounts;

grant select, insert, update, delete on private.proposals to api_accounts;
alter table private.proposals enable row level security;
create policy "api_accounts lee las propuestas" on private.proposals for select to api_accounts using (true);
create policy "api_accounts retira las propuestas" on private.proposals for delete to api_accounts using (state = 'pending');
-- Enviar o reenviar: nunca puede dejar una propuesta ya decidida.
create policy "api_accounts envía propuestas" on private.proposals for insert to api_accounts with check (state = 'pending');
create policy "api_accounts reenvía propuestas" on private.proposals for update to api_accounts
  using (true) with check (state = 'pending');

commit;
