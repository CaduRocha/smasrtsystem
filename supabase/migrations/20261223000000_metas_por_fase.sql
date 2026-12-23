-- Metas de receita por fase da venda do evento (a meta total continua em revenue_goal).
-- Pré-venda interna e externa entra no e-mail de resumo; aquecimento e reta final ficam só no cadastro.
alter table public.events add column if not exists presale_revenue_goal numeric(14,2) not null default 0;
alter table public.events add column if not exists warmup_revenue_goal numeric(14,2) not null default 0;
alter table public.events add column if not exists final_revenue_goal numeric(14,2) not null default 0;

-- SmartSummit 2027: meta total R$ 706 mil e pré-venda R$ 247 mil.
-- Preencha aquecimento e reta final aqui ou em Edições do evento.
update public.events set revenue_goal = 706000, presale_revenue_goal = 247000
  where sympla_url like '%3645571%';
