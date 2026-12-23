-- Agendador do resumo de vendas diário: todo dia às 06:30 de Brasília (09:30 UTC; o Brasil não tem horário de verão).
-- Rode UMA vez no SQL Editor do Supabase de produção, depois da migração 20261223100000_resumo_vendas_diario.sql.
--
-- Antes de rodar:
--   1. Troque COLE_AQUI_O_CRON_SECRET pelo mesmo valor da variável CRON_SECRET do projeto no Vercel.
--   2. Confira o endereço do backoffice em url.
--
-- Para pausar o envio, use o botão na tela de Vendas (não precisa mexer aqui).
-- Para remover o agendador de vez: select cron.unschedule('resumo-vendas-diario');

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- o segredo fica no Vault, não no texto do agendamento
select vault.create_secret('COLE_AQUI_O_CRON_SECRET', 'sales_report_cron_secret', 'Bearer da rota /api/cron/sales-report')
  where not exists (select 1 from vault.secrets where name = 'sales_report_cron_secret');

select cron.schedule('resumo-vendas-diario', '30 9 * * *', $$
  select net.http_post(
    url := 'https://admin.smartsummit.com.br/api/cron/sales-report',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'sales_report_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 90000
  );
$$);

-- Conferir:   select * from cron.job where jobname = 'resumo-vendas-diario';
-- Execuções:  select * from cron.job_run_details order by start_time desc limit 5;
-- Respostas:  select status_code, content, created from net._http_response order by created desc limit 5;
