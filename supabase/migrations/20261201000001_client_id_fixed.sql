-- Workspace · Las filas de Resultados y Rentabilidad no cambian de cliente.
-- Las políticas dejan escribir a quien está en el cliente de antes y en el de después, así que alguien que está en
-- dos clientes podía mover un producto o una cifra de uno a otro cambiando client_id. Campañas, entregables y
-- tareas ya lo impedían con su trigger; estas tablas, no.

create or replace function public.keep_client_id() returns trigger
language plpgsql as $$
begin
  if new.client_id is distinct from old.client_id then
    raise exception 'Ese elemento pertenece a otro cliente.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger client_metrics_monthly_keep_client before update on public.client_metrics_monthly
  for each row execute function public.keep_client_id();
create trigger client_meta_ads_keep_client before update on public.client_meta_ads
  for each row execute function public.keep_client_id();
create trigger client_cost_settings_keep_client before update on public.client_cost_settings
  for each row execute function public.keep_client_id();
create trigger client_fixed_costs_keep_client before update on public.client_fixed_costs
  for each row execute function public.keep_client_id();
create trigger client_products_keep_client before update on public.client_products
  for each row execute function public.keep_client_id();
create trigger client_product_sales_keep_client before update on public.client_product_sales
  for each row execute function public.keep_client_id();
create trigger client_monthly_expenses_keep_client before update on public.client_monthly_expenses
  for each row execute function public.keep_client_id();
