-- Itens de cada pedido da Sympla: [{name, price, quantity}]. Separa ingressos pagos de cortesias e guarda o nome do produto.
alter table public.ticket_sales add column if not exists items jsonb not null default '[]'::jsonb;

-- Festa de 10 anos: outro evento na Sympla, com meta própria de receita.
alter table public.ticket_sales add column if not exists source text not null default 'evento' check (source in ('evento', 'festa'));
alter table public.events add column if not exists party_sympla_url text not null default '';
alter table public.events add column if not exists party_revenue_goal numeric(14,2) not null default 0;
update public.events set party_sympla_url = '3687656', party_revenue_goal = 407000
  where sympla_url like '%3645571%' and party_sympla_url = '';
