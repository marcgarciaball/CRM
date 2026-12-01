-- Workspace · Ideas por cliente
-- Ideas sueltas o de un brainstorming, con fecha aproximada (mes, día 1) y estado. Las mismas reglas que Recursos:
-- leer, cualquier persona del cliente; crear y editar, si el cliente no está archivado; borrar, solo la Propiedad.

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '' check (char_length(body) <= 5000),
  target_month date check (target_month is null or extract(day from target_month) = 1),
  target_label text not null default '' check (char_length(target_label) <= 60),
  status text not null default 'open' check (status in ('open', 'used', 'discarded')),
  version int not null default 1,
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ideas_client_idx on public.ideas (client_id, status, target_month);

-- Versión y fecha de cambio; autoría intocable. (touch_row no sirve: maneja archived_at, que aquí no existe.)
create function public.ideas_touch() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end $$;

create trigger ideas_creator before insert on public.ideas for each row execute function public.set_creator();
create trigger a_ideas_touch before update on public.ideas for each row execute function public.ideas_touch();
create trigger ideas_keep_client before update on public.ideas for each row execute function public.keep_client_id();

alter table public.ideas enable row level security;
revoke all on public.ideas from public, anon, authenticated;
grant select, insert, update, delete on public.ideas to authenticated;

create policy ideas_select on public.ideas for select to authenticated using (public.is_client_member(client_id));
create policy ideas_insert on public.ideas for insert to authenticated with check (public.can_write_client(client_id));
create policy ideas_update on public.ideas for update to authenticated
  using (public.can_write_client(client_id)) with check (public.can_write_client(client_id));
create policy ideas_delete on public.ideas for delete to authenticated
  using (public.is_client_owner(client_id) and public.can_write_client(client_id));
