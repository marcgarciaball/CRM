-- Workspace · Notas por cliente
-- Documentos con formato (weeklies y demás) guardados como JSON del editor (Tiptap) más su texto plano para buscar.
-- Las mismas reglas que Ideas: leer, cualquier persona del cliente; crear y editar, si el cliente no está archivado;
-- borrar, solo la Propiedad.

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  note_date date not null default ((now() at time zone 'Europe/Madrid')::date),
  content jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  content_text text not null default '' check (char_length(content_text) <= 100000),
  version int not null default 1,
  created_by uuid references public.profiles (id) default auth.uid(),
  updated_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_client_idx on public.notes (client_id, note_date desc);

-- Versión, fecha y persona del último cambio; autoría intocable.
create function public.notes_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), old.updated_by);
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end $$;

create function public.notes_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end $$;

create trigger notes_creator before insert on public.notes for each row execute function public.set_creator();
create trigger notes_updater before insert on public.notes for each row execute function public.notes_creator();
create trigger a_notes_touch before update on public.notes for each row execute function public.notes_touch();
create trigger notes_keep_client before update on public.notes for each row execute function public.keep_client_id();

alter table public.notes enable row level security;
revoke all on public.notes from public, anon, authenticated;
grant select, insert, update, delete on public.notes to authenticated;

create policy notes_select on public.notes for select to authenticated using (public.is_client_member(client_id));
create policy notes_insert on public.notes for insert to authenticated with check (public.can_write_client(client_id));
create policy notes_update on public.notes for update to authenticated
  using (public.can_write_client(client_id)) with check (public.can_write_client(client_id));
create policy notes_delete on public.notes for delete to authenticated
  using (public.is_client_owner(client_id) and public.can_write_client(client_id));
