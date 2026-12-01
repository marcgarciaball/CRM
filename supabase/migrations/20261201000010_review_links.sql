-- Workspace · Enlace de revisión para el cliente.
-- La Propiedad crea un enlace por cliente (para una persona: «Maite», «Dirección»…). Quien lo abre, sin cuenta,
-- ve las piezas en revisión y puede validarlas, pedir cambios o comentar. El enlace caduca y se puede revocar.
-- Solo se guarda el hash del enlace: si se pierde, se crea otro.
-- Lo que haga quien revisa queda a su nombre (`guest`) en comentarios, historial y validación.

create table public.review_links (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients (id) on delete cascade,
  token_hash text not null unique,
  label text not null check (char_length(label) between 1 and 80),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_used_at timestamptz
);
create index review_links_client_idx on public.review_links (client_id);

alter table public.review_links enable row level security;
revoke all on public.review_links from public, anon, authenticated;
grant select, insert, update on public.review_links to authenticated;
create policy review_links_select on public.review_links for select to authenticated
  using (public.is_client_owner(client_id));
create policy review_links_insert on public.review_links for insert to authenticated
  with check (public.is_client_owner(client_id) and public.can_write_client(client_id));
create policy review_links_update on public.review_links for update to authenticated
  using (public.is_client_owner(client_id)) with check (public.is_client_owner(client_id));
create trigger review_links_keep_client before update on public.review_links
  for each row execute function public.keep_client_id();

alter table public.comments add column guest_name text check (char_length(guest_name) between 1 and 80);
alter table public.deliverables add column approved_by_guest text check (char_length(approved_by_guest) between 1 and 80);

-- Historial: sin sesión, la acción va a nombre de quien revisa.
create or replace function public.log_activity(p_type text, p_id uuid, p_action text, p_detail jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.activity_log (entity_type, entity_id, client_id, actor_id, action, detail)
  values (p_type, p_id,
          case p_type
            when 'deliverable' then (select client_id from public.deliverables where id = p_id)
            when 'task' then (select client_id from public.tasks where id = p_id)
          end,
          auth.uid(), p_action,
          coalesce(p_detail, '{}'::jsonb) || case
            when auth.uid() is null and nullif(current_setting('app.review_guest', true), '') is not null
            then jsonb_build_object('guest', current_setting('app.review_guest', true)) else '{}'::jsonb end);
$$;

-- `create or replace` conserva los permisos revocados en migraciones anteriores.
create or replace function public.deliverables_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  allowed text[];
  parking constant text[] := array['on_hold', 'waiting_client', 'waiting_marketing', 'discarded'];
begin
  -- Cambios internos (invalidación desde otro trigger): no se revalidan.
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Campos que solo gestiona el servidor.
  new.revision := old.revision;
  new.approved_revision := old.approved_revision;
  new.approved_by := old.approved_by;
  new.approved_at := old.approved_at;
  new.approved_by_guest := old.approved_by_guest;

  if new.copy is distinct from old.copy or new.copy_in is distinct from old.copy_in then
    if new.status is distinct from old.status then
      raise exception 'Guarda el cambio de copy antes de cambiar el estado.';
    end if;
    new.revision := old.revision + 1;
    -- El copy validado ha cambiado: vuelve a revisión (también si ya estaba publicado).
    if old.status in ('approved', 'scheduled', 'published') then
      new.status := 'in_review';
    end if;
  elsif new.status is distinct from old.status then
    allowed := case
      when old.status = 'idea' then array['in_preparation', 'in_review'] || parking
      when old.status = 'in_preparation' then array['idea', 'in_review'] || parking
      when old.status = 'in_review' then array['in_preparation', 'changes_requested', 'approved'] || parking
      when old.status = 'changes_requested' then array['in_preparation', 'in_review'] || parking
      when old.status = 'approved' then array['scheduled', 'published', 'changes_requested'] || parking
      when old.status = 'scheduled' then array['approved', 'published', 'changes_requested'] || parking
      when old.status in ('on_hold', 'waiting_client', 'waiting_marketing')
        then array['in_preparation', 'in_review', 'approved'] || parking
      when old.status = 'discarded' then array['in_preparation']
      else array[]::text[]
    end;
    if not (new.status = any (allowed)) then
      if old.status = 'published' then
        raise exception 'Un entregable publicado no cambia de estado: edita su contenido para crear una nueva revisión.';
      end if;
      raise exception 'Cambio de estado no permitido (% → %).', old.status, new.status;
    end if;
    if new.status = 'approved' and old.status = 'in_review' then
      -- Valida la Propiedad del cliente o, sin sesión, quien abre un enlace de revisión de ese cliente
      -- (lo marca `review_decide` en esta misma transacción).
      if auth.uid() is null and current_setting('app.review_client', true) = new.client_id::text then
        new.approved_by := null;
        new.approved_by_guest := nullif(current_setting('app.review_guest', true), '');
      elsif public.is_client_owner(new.client_id) then
        new.approved_by := auth.uid();
        new.approved_by_guest := null;
      else
        raise exception 'Solo una persona propietaria del cliente puede aprobar un entregable.' using errcode = '42501';
      end if;
      new.approved_revision := new.revision;
      new.approved_at := now();
    end if;
    if new.status in ('approved', 'scheduled', 'published')
       and new.approved_revision is distinct from new.revision then
      raise exception 'La revisión actual no está aprobada.';
    end if;
    if new.status = 'published' and new.published_on is null then
      raise exception 'Indica la fecha real de publicación.';
    end if;
  end if;

  if new.status = 'scheduled' and new.planned_date is null then
    raise exception 'Un entregable programado necesita fecha prevista de publicación.';
  end if;
  -- La fecha real solo se registra al marcar como publicado.
  if new.published_on is distinct from old.published_on
     and not (new.status = 'published' and old.status is distinct from 'published') then
    new.published_on := old.published_on;
  end if;
  return new;
end $$;

-- ── Funciones del enlace (sin sesión: rol anon) ──────────────────────────────
-- Todas reciben el enlace en claro y lo comparan por su hash. Un enlace vale si no está revocado ni caducado y
-- el cliente no está archivado.
create function public.review_link_client(p_token text) returns uuid
language sql stable security definer set search_path = public as $$
  select l.client_id from public.review_links l join public.clients c on c.id = l.client_id
   where l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
     and l.revoked_at is null and l.expires_at > now() and c.archived_at is null;
$$;

create function public.review_open(p_token text)
returns table (client_id uuid, client_name text, label text, expires_at timestamptz)
language sql security definer set search_path = public as $$
  update public.review_links l set last_used_at = now()
    from public.clients c
   where c.id = l.client_id and l.client_id = public.review_link_client(p_token)
     and l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  returning l.client_id, c.name, l.label, l.expires_at;
$$;

-- Piezas que ve quien revisa: las que esperan revisión o cambios y las validadas o programadas que aún no han salido.
create function public.review_pieces(p_token text)
returns table (id uuid, title text, channel text, status text, formats text, creative_format text, copy text,
               copy_in text, inspo text, planned_date date, revision integer, campaign_name text,
               approved_by_guest text, approver_name text, approved_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d.id, d.title, d.channel, d.status, d.formats, d.creative_format, d.copy, d.copy_in, d.inspo, d.planned_date,
         d.revision, c.name, d.approved_by_guest, p.display_name, d.approved_at
    from public.deliverables d
    left join public.campaigns c on c.id = d.campaign_id
    left join public.profiles p on p.id = d.approved_by
   where d.client_id = public.review_link_client(p_token) and d.archived_at is null
     and d.status in ('in_review', 'changes_requested', 'approved', 'scheduled')
   order by (d.status = 'in_review') desc, d.planned_date nulls last, d.title;
$$;

create function public.review_assets(p_token text)
returns table (id uuid, deliverable_id uuid, kind text, file_name text, sort_order integer)
language sql stable security definer set search_path = public as $$
  select a.id, a.deliverable_id, a.kind, a.file_name, a.sort_order
    from public.deliverable_assets a join public.deliverables d on d.id = a.deliverable_id
   where d.client_id = public.review_link_client(p_token) and d.archived_at is null
     and d.status in ('in_review', 'changes_requested', 'approved', 'scheduled')
   order by a.deliverable_id, a.sort_order;
$$;

create function public.review_asset(p_token text, p_asset uuid)
returns table (storage_path text, mime_type text, file_name text)
language sql stable security definer set search_path = public as $$
  select a.storage_path, a.mime_type, a.file_name
    from public.deliverable_assets a join public.deliverables d on d.id = a.deliverable_id
   where a.id = p_asset and d.client_id = public.review_link_client(p_token) and d.archived_at is null
     and d.status in ('in_review', 'changes_requested', 'approved', 'scheduled');
$$;

create function public.review_comments(p_token text)
returns table (deliverable_id uuid, author text, guest boolean, body text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.deliverable_id, coalesce(m.guest_name, p.display_name, 'Equipo'), m.guest_name is not null, m.body, m.created_at
    from public.comments m join public.deliverables d on d.id = m.deliverable_id
    left join public.profiles p on p.id = m.created_by
   where d.client_id = public.review_link_client(p_token) and d.archived_at is null
     and d.status in ('in_review', 'changes_requested', 'approved', 'scheduled')
   order by m.created_at;
$$;

-- Validar, pedir cambios o solo comentar. `p_revision` es la revisión que la persona ha visto: si la pieza ha
-- cambiado desde entonces, no se valida algo que no ha visto.
create function public.review_decide(p_token text, p_deliverable uuid, p_revision integer, p_decision text,
                                     p_name text, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_client uuid := public.review_link_client(p_token);
  v_name text := btrim(coalesce(p_name, ''));
  v_body text := btrim(coalesce(p_comment, ''));
  d public.deliverables;
begin
  if v_client is null then
    raise exception 'Este enlace ya no es válido. Pide uno nuevo.' using errcode = 'P0001';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception 'Escribe tu nombre.' using errcode = 'P0001';
  end if;
  if p_decision not in ('approve', 'changes', 'comment') then
    raise exception 'Acción no válida.' using errcode = 'P0001';
  end if;
  select * into d from public.deliverables where id = p_deliverable and client_id = v_client and archived_at is null for update;
  if not found or d.status not in ('in_review', 'changes_requested', 'approved', 'scheduled') then
    raise exception 'Esta pieza ya no está en revisión.' using errcode = 'P0001';
  end if;
  if p_decision <> 'comment' then
    if d.status <> 'in_review' then
      raise exception 'Esta pieza ya no está en revisión.' using errcode = 'P0001';
    end if;
    if d.revision <> p_revision then
      raise exception 'La pieza ha cambiado desde que la abriste. Recarga la página para ver la versión actual.' using errcode = 'P0001';
    end if;
  end if;
  if (p_decision <> 'approve') and v_body = '' then
    raise exception 'Escribe qué cambiarías.' using errcode = 'P0001';
  end if;

  perform set_config('app.review_client', v_client::text, true);
  perform set_config('app.review_guest', v_name, true);
  if v_body <> '' then
    insert into public.comments (deliverable_id, body, guest_name) values (d.id, left(v_body, 5000), v_name);
  end if;
  if p_decision = 'approve' then
    update public.deliverables set status = 'approved' where id = d.id;
  elsif p_decision = 'changes' then
    update public.deliverables set status = 'changes_requested' where id = d.id;
  end if;
  perform set_config('app.review_client', '', true);
  perform set_config('app.review_guest', '', true);
end $$;

revoke all on function public.review_link_client(text), public.review_open(text), public.review_pieces(text),
  public.review_assets(text), public.review_asset(text, uuid), public.review_comments(text),
  public.review_decide(text, uuid, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.review_open(text), public.review_pieces(text), public.review_assets(text),
  public.review_asset(text, uuid), public.review_comments(text),
  public.review_decide(text, uuid, integer, text, text, text) to anon, authenticated;
