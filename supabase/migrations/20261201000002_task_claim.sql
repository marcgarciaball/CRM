-- Workspace · Una tarea «En curso» siempre tiene a alguien detrás.
-- Si alguien pone en curso una tarea sin responsable (al crearla o al cambiar el estado), pasa a ser suya.
-- No cambia nada si ya tenía responsable. El nombre empieza por «a0_» para ejecutarse antes que el resto de
-- triggers de tareas (guardia de cliente, historial), que ven así la persona ya asignada.

create or replace function public.claim_task_in_progress() returns trigger
language plpgsql as $$
begin
  if new.status = 'in_progress' and new.assignee_id is null and auth.uid() is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'in_progress') then
    new.assignee_id := auth.uid();
  end if;
  return new;
end;
$$;

create trigger a0_tasks_claim before insert or update on public.tasks
  for each row execute function public.claim_task_in_progress();
