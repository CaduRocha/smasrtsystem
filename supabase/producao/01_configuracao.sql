-- Gerado por scripts/gen-seed-sql.mjs a partir de packages/shared/src/lib/data/mock/seed.ts. Não edite à mão.
-- PRODUÇÃO: só a configuração do PRD. Sem amostras e sem login. Rode uma vez, depois de `supabase db push`.
begin;
insert into public.events (id, name, year, slug, description, start_date, end_date, venue, address, city, state, status, site_url, sympla_url, notes, ticket_goal, revenue_goal) values
  ('00000000-0000-4000-8001-0000000007eb', 'SmartSummit 2027', 2027, 'smartsummit-2027', 'A 10ª edição do evento que conecta o Rio ao futuro dos negócios: dois dias de conteúdo sobre investimentos, inovação e empreendedorismo, feira de negócios e relacionamento.', '2027-03-04', '2027-03-05', 'ExpoRio Cidade Nova', 'R. Beatriz Larragoiti Lucas, s/n · Cidade Nova', 'Rio de Janeiro', 'RJ', 'vendas-abertas', 'https://smartsummit.com.br', 'https://www.sympla.com.br/evento/smart-summit-2027/3645571', 'Edição comemorativa de 10 anos.', 10000, 6500000)
on conflict (id) do nothing;

insert into public.roles (id, name, description, system, permissions) values
  ('00000000-0000-4000-8002-000000000001', 'Administrador da edição', 'Acesso total à edição, inclusive usuários e perfis.', true, '{"dashboard":["ver","criar","editar","excluir","importar","exportar","publicar"],"eventos":["ver","criar","editar","excluir","importar","exportar","publicar"],"site":["ver","criar","editar","excluir","importar","exportar","publicar"],"palestrantes":["ver","criar","editar","excluir","importar","exportar","publicar"],"palestras":["ver","criar","editar","excluir","importar","exportar","publicar"],"patrocinadores":["ver","criar","editar","excluir","importar","exportar","publicar"],"palcos":["ver","criar","editar","excluir","importar","exportar","publicar"],"programacao":["ver","criar","editar","excluir","importar","exportar","publicar"],"ingressos":["ver","criar","editar","excluir","importar","exportar","publicar"],"camarotes":["ver","criar","editar","excluir","importar","exportar","publicar"],"tarefas":["ver","criar","editar","excluir","importar","exportar","publicar"],"usuarios":["ver","criar","editar","excluir","importar","exportar","publicar"]}'::jsonb),
  ('00000000-0000-4000-8002-000000000002', 'Marketing', 'Conteúdo do site, palestrantes, palestras e programação.', true, '{"dashboard":["ver"],"site":["ver","criar","editar","importar","exportar","publicar"],"palestrantes":["ver","criar","editar","importar","exportar","publicar"],"palestras":["ver","criar","editar","importar","exportar","publicar"],"patrocinadores":["ver","criar","editar","importar","exportar","publicar"],"palcos":["ver","criar","editar","importar","exportar","publicar"],"programacao":["ver","criar","editar","importar","exportar","publicar"],"tarefas":["ver","criar","editar"]}'::jsonb),
  ('00000000-0000-4000-8002-000000000003', 'Comercial', 'Patrocinadores, ingressos e camarotes.', true, '{"dashboard":["ver"],"patrocinadores":["ver","criar","editar","importar","exportar"],"ingressos":["ver","importar","exportar"],"camarotes":["ver","criar","editar","exportar"],"tarefas":["ver","criar","editar"]}'::jsonb),
  ('00000000-0000-4000-8002-000000000004', 'Produção', 'Palcos, programação e tarefas de produção.', true, '{"dashboard":["ver"],"palcos":["ver","criar","editar"],"programacao":["ver","editar"],"palestrantes":["ver"],"tarefas":["ver","criar","editar","excluir"]}'::jsonb),
  ('00000000-0000-4000-8002-000000000005', 'Operacional', 'Tarefas e consulta de programação e camarotes.', true, '{"dashboard":["ver"],"programacao":["ver"],"camarotes":["ver"],"tarefas":["ver","criar","editar"]}'::jsonb)
on conflict (id) do nothing;

insert into public.tracks (id, event_id, name, description, color) values
  ('00000000-0000-4000-8004-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Investimentos', 'Renda fixa, renda variável, fundos e alocação.', 1)
on conflict (id) do nothing;

insert into public.stages (id, event_id, name, description, location, capacity, status) values
  ('00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Palco Principal', 'Keynotes e painéis de abertura.', 'Pavilhão 1', 3000, 'ativo')
on conflict (id) do nothing;

insert into public.sponsor_categories (id, event_id, name, sort_order, price, slots, benefits) values
  ('00000000-0000-4000-8006-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Master', 1, 600000, 1, array['Naming do palco principal', 'Estande de 120 m²', '40 ingressos VIP', 'Fala na abertura']::text[]),
  ('00000000-0000-4000-8006-000000000002', '00000000-0000-4000-8001-0000000007eb', 'Prime', 2, 300000, 6, array['Estande de 60 m²', '20 ingressos VIP', 'Painel patrocinado']::text[]),
  ('00000000-0000-4000-8006-000000000003', '00000000-0000-4000-8001-0000000007eb', 'Smart Pro', 3, 150000, 8, array['Estande de 36 m²', '10 ingressos VIP', 'Logo no backdrop']::text[]),
  ('00000000-0000-4000-8006-000000000004', '00000000-0000-4000-8001-0000000007eb', 'Smart', 4, 80000, 20, array['Estande de 18 m²', '6 ingressos VIP', 'Logo no site']::text[]),
  ('00000000-0000-4000-8006-000000000005', '00000000-0000-4000-8001-0000000007eb', 'Basic Pro', 5, 40000, 8, array['Estande de 9 m²', '4 ingressos feira', 'Logo no site']::text[]),
  ('00000000-0000-4000-8006-000000000006', '00000000-0000-4000-8001-0000000007eb', 'Parceiro Estratégico', 6, 15000, 20, array['Logo no site', '2 ingressos VIP']::text[]),
  ('00000000-0000-4000-8006-000000000007', '00000000-0000-4000-8001-0000000007eb', 'Media Partner', 7, 0, 6, array['Permuta de mídia', 'Credencial de imprensa']::text[]),
  ('00000000-0000-4000-8006-000000000008', '00000000-0000-4000-8001-0000000007eb', 'App Oficial', 8, 0, 1, array['Permuta de tecnologia', 'Logo na sinalização']::text[])
on conflict (id) do nothing;

insert into public.ticket_categories (id, event_id, name, kind, days, price, capacity, perks) values
  ('00000000-0000-4000-800c-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Feira Normal · 1 dia', 'Feira', 1, 290, 4500, array['Acesso à feira de negócios', 'Plenária e palcos abertos', 'Certificado digital']::text[]),
  ('00000000-0000-4000-800c-000000000002', '00000000-0000-4000-8001-0000000007eb', 'Feira Normal · 2 dias', 'Feira', 2, 490, 4000, array['Acesso à feira de negócios', 'Plenária e palcos abertos', 'Certificado digital']::text[]),
  ('00000000-0000-4000-800c-000000000003', '00000000-0000-4000-8001-0000000007eb', 'VIP · 1 dia', 'VIP', 1, 990, 700, array['Tudo do ingresso Feira', 'Lounge VIP com open food', 'Lugar reservado na Plenária', 'Networking com palestrantes']::text[]),
  ('00000000-0000-4000-800c-000000000004', '00000000-0000-4000-8001-0000000007eb', 'VIP · 2 dias', 'VIP', 2, 1690, 600, array['Tudo do ingresso Feira', 'Lounge VIP com open food', 'Lugar reservado na Plenária', 'Networking com palestrantes', 'Kit exclusivo']::text[])
on conflict (id) do nothing;

insert into public.booths (id, event_id, code, sector, capacity, price, status, notes) values
  ('00000000-0000-4000-800f-000000000001', '00000000-0000-4000-8001-0000000007eb', 'A1', 'Mezanino A', 12, 36000, 'disponivel', ''),
  ('00000000-0000-4000-800f-000000000002', '00000000-0000-4000-8001-0000000007eb', 'A2', 'Mezanino A', 12, 36000, 'disponivel', ''),
  ('00000000-0000-4000-800f-000000000003', '00000000-0000-4000-8001-0000000007eb', 'A3', 'Mezanino A', 12, 36000, 'disponivel', ''),
  ('00000000-0000-4000-800f-000000000004', '00000000-0000-4000-8001-0000000007eb', 'A4', 'Mezanino A', 16, 44000, 'disponivel', ''),
  ('00000000-0000-4000-800f-000000000005', '00000000-0000-4000-8001-0000000007eb', 'B1', 'Mezanino B', 10, 28000, 'disponivel', ''),
  ('00000000-0000-4000-800f-000000000006', '00000000-0000-4000-8001-0000000007eb', 'B2', 'Mezanino B', 10, 28000, 'disponivel', ''),
  ('00000000-0000-4000-800f-000000000007', '00000000-0000-4000-8001-0000000007eb', 'B3', 'Mezanino B', 10, 28000, 'disponivel', ''),
  ('00000000-0000-4000-800f-000000000008', '00000000-0000-4000-8001-0000000007eb', 'B4', 'Mezanino B', 10, 28000, 'disponivel', '')
on conflict (id) do nothing;

commit;