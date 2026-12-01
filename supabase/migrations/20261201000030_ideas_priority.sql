-- Workspace · Ideas: prioridad y esfuerzo como datos (antes iban escritos dentro del texto).
alter table public.ideas
  add column priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  add column effort text check (effort is null or effort in ('low', 'medium', 'high'));
