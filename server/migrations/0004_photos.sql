-- Fotos de los spots públicos. Se ejecuta una sola vez, en el editor SQL de Supabase, después de 0003.
begin;

-- Solo dice qué fotos tiene cada spot. Las imágenes están en Supabase Storage, en "<id>/large.jpg" y "<id>/small.jpg".
create table public.spot_photos (
  id uuid primary key,
  spot_id text not null references public.spots (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index spot_photos_spot on public.spot_photos (spot_id, created_at);

grant select on public.spot_photos to api_reader;
alter table public.spot_photos enable row level security;
create policy "api_reader lee las fotos" on public.spot_photos for select to api_reader using (true);

-- Como las propuestas (0003): la API no escribe por su cuenta y solo decide quien es administrador.
-- Devuelve 'added', 'limit' o null si el spot no existe.
create function private.add_photo(admin_id uuid, spot text, photo uuid, maximum int) returns text
language plpgsql security definer set search_path = '' as $$
begin
  -- Bloquea el spot: dos subidas a la vez no pueden pasar del máximo.
  perform from public.spots s where s.id = spot and private.is_admin(admin_id) for update;
  if not found then
    return null;
  end if;
  if (select count(*) from public.spot_photos p where p.spot_id = spot) >= maximum then
    return 'limit';
  end if;
  insert into public.spot_photos (id, spot_id) values (photo, spot);
  return 'added';
end
$$;

create function private.remove_photo(admin_id uuid, photo uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.spot_photos p where p.id = photo and private.is_admin(admin_id);
  return found;
end
$$;

revoke execute on function private.add_photo(uuid, text, uuid, int), private.remove_photo(uuid, uuid) from public;
grant execute on function private.add_photo(uuid, text, uuid, int), private.remove_photo(uuid, uuid) to api_accounts;

-- Cualquiera puede ver las imágenes. Solo un administrador, con su propia sesión, puede subirlas o borrarlas.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spot-photos', 'spot-photos', true, 2097152, array['image/jpeg']);

grant execute on function private.is_admin(uuid) to authenticated;
create policy "un administrador ve las fotos" on storage.objects for select to authenticated
  using (bucket_id = 'spot-photos' and private.is_admin((select auth.uid())));
create policy "un administrador sube fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'spot-photos' and private.is_admin((select auth.uid())));
create policy "un administrador borra fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'spot-photos' and private.is_admin((select auth.uid())));

commit;
