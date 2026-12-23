-- Envio diário do resumo de vendas (06:30 de Brasília). Uma agenda por edição; ligar/desligar na tela de Vendas.
-- Quem dispara é o pg_cron (ver supabase/producao/02_resumo_diario.sql); a rota /api/cron/sales-report lê esta tabela.
create table if not exists public.sales_report_schedules (
  event_id uuid primary key references public.events(id),
  enabled boolean not null default false,
  recipients text[] not null default '{}',
  event_label text not null default '',
  note text not null default '',
  last_run_at timestamptz,          -- último envio (automático ou teste)
  last_status text not null default '',
  last_auto_at timestamptz,         -- último envio do agendador: evita mandar duas vezes no mesmo dia
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.sales_report_schedules enable row level security;

-- tabela nova não herda as permissões dadas em 20261210190000_permissoes_api.sql
grant select, insert, update on public.sales_report_schedules to authenticated;
grant all on public.sales_report_schedules to service_role;

-- cria as políticas só se ainda não existirem (pode rodar de novo sem erro e sem apagar nada)
do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'sales_report_schedules' and policyname = 'sales_report_schedules_select') then
    create policy sales_report_schedules_select on public.sales_report_schedules for select to authenticated
      using (event_id = public.current_event_id() and public.can('ingressos', 'ver'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'sales_report_schedules' and policyname = 'sales_report_schedules_insert') then
    create policy sales_report_schedules_insert on public.sales_report_schedules for insert to authenticated
      with check (event_id = public.current_event_id() and public.can('ingressos', 'editar'));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'sales_report_schedules' and policyname = 'sales_report_schedules_update') then
    create policy sales_report_schedules_update on public.sales_report_schedules for update to authenticated
      using (event_id = public.current_event_id() and public.can('ingressos', 'editar'))
      with check (event_id = public.current_event_id());
  end if;
end $$;
