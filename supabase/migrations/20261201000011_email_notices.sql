-- Workspace · Avisos por email (Resend).
-- Cada persona elige si recibe por email lo que le aparece en Novedades (al momento) y un resumen por la mañana con
-- lo que vence hoy o mañana y lo atrasado. `notices_emailed_at`: hasta dónde se le ha enviado; empieza ahora, así
-- que nadie recibe de golpe las novedades antiguas.
alter table public.profiles
  add column email_notices boolean not null default true,
  add column email_digest boolean not null default true,
  add column notices_emailed_at timestamptz not null default now();
