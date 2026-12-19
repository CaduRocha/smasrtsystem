-- Gerado por scripts/gen-seed-sql.mjs a partir de packages/shared/src/lib/data/mock/seed.ts. Não edite à mão.
-- Configuração inicial do PRD (perfis, categorias de cota e de ingresso, 8 camarotes) + 1 amostra de cada funcionalidade.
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

insert into public.profiles (id, name, email, status, role_id, event_id) values
  ('00000000-0000-4000-8003-000000000001', 'Ana Ribeiro', 'ana.ribeiro@exemplo.com', 'ativo', '00000000-0000-4000-8002-000000000001', '00000000-0000-4000-8001-0000000007eb')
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

insert into public.sponsors (id, event_id, company, cnpj, contact_name, email, whatsapp, sales_rep, description, notes, category_id, website, value, status, published, logo_style, files, history) values
  ('00000000-0000-4000-8007-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Vértice Capital', '12.345.678/0001-90', 'Luana Prado', 'luana.prado@verticecapital.com.br', '(21) 98765-4321', 'Ana Ribeiro', 'Vértice Capital é patrocinadora Prime do SmartSummit 2027.', '', '00000000-0000-4000-8006-000000000002', 'https://example.com/patrocinador/vertice-capital', 300000, 'pago', true, 1, '[{"id":"00000000-0000-4000-8008-000000000001","kind":"Logo","name":"logo-vertice-capital.svg","size":"48 KB","uploadedAt":"2026-10-14"}]'::jsonb, '[{"at":"02/10/2026 09:05","user":"Ana Ribeiro","action":"Cadastrou o patrocinador"}]'::jsonb)
on conflict (id) do nothing;

insert into public.speakers (id, event_id, full_name, name, role, company, bio, photo_seed, email, cpf, whatsapp, category, source, internal_notes, status, published, featured, assets, coupons, submitted_at) values
  ('00000000-0000-4000-8009-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Rafael Moreira Lima', 'Rafael Moreira', 'CEO', 'Vértice Capital', 'Fundou a Vértice Capital em 2012 e transformou a casa em uma das maiores redes de assessoria de investimentos do Rio de Janeiro.', 2, 'rafael.moreira@exemplo.com', '123.456.789-09', '(21) 99876-5432', 'Top Speaker', 'manual', 'Pediu camarim individual.', 'confirmado', true, true, '[{"kind":"feed","status":"aprovada","mode":"auto","by":"Sistema","at":"2026-11-20 10:00"},{"kind":"stories","status":"aprovada","mode":"auto","by":"Sistema","at":"2026-11-20 10:00"},{"kind":"site","status":"aprovada","mode":"auto","by":"Sistema","at":"2026-11-20 10:00"}]'::jsonb, '{"free":{"code":"PAL-RAFAEL-7H7","discount":100,"maxUses":1,"status":"ativo"},"friends":{"code":"PAL-RAFAELM27","discount":15,"maxUses":0,"status":"ativo"}}'::jsonb, null),
  ('00000000-0000-4000-8009-000000000002', '00000000-0000-4000-8001-0000000007eb', 'Lívia Barreto Monteiro', 'Lívia Barreto', 'Head de Produto', 'Bossa Bank', 'Lidera produtos digitais de investimento para o público jovem e já lançou três apps com mais de 1 milhão de usuários.', 26, 'livia.barreto@exemplo.com', '987.654.321-00', '(21) 98811-2233', 'Palestrante', 'site', 'Protocolo SS27-DEMO01. Consentimento LGPD registrado em 2026-12-01 21:14.', 'pre-cadastro', false, false, '[{"kind":"feed","status":"pendente","mode":"auto"},{"kind":"stories","status":"pendente","mode":"auto"},{"kind":"site","status":"pendente","mode":"auto"}]'::jsonb, '{}'::jsonb, '2026-12-01 21:14')
on conflict (id) do nothing;

insert into public.talks (id, event_id, title, description, theme, track_id, format, status, published, tags, stage_id, sponsor_id) values
  ('00000000-0000-4000-800a-000000000001', '00000000-0000-4000-8001-0000000007eb', 'O futuro da assessoria de investimentos', 'Como a assessoria muda com tecnologia, regulação e um investidor mais exigente.', 'Assessoria', '00000000-0000-4000-8004-000000000001', 'Keynote', 'confirmada', true, array['IA', 'Regulação']::text[], '00000000-0000-4000-8005-000000000001', '00000000-0000-4000-8007-000000000001')
on conflict (id) do nothing;

insert into public.talk_speakers (talk_id, speaker_id, role, position) values
  ('00000000-0000-4000-800a-000000000001', '00000000-0000-4000-8009-000000000001', 'principal', 0)
on conflict do nothing;

insert into public.sessions (id, event_id, talk_id, stage_id, date, start_time, end_time, status, notes) values
  ('00000000-0000-4000-800b-000000000001', '00000000-0000-4000-8001-0000000007eb', '00000000-0000-4000-800a-000000000001', '00000000-0000-4000-8005-000000000001', '2027-03-04', '09:30', '10:20', 'confirmada', '')
on conflict (id) do nothing;

insert into public.ticket_categories (id, event_id, name, kind, days, price, capacity, perks) values
  ('00000000-0000-4000-800c-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Feira Normal · 1 dia', 'Feira', 1, 290, 4500, array['Acesso à feira de negócios', 'Plenária e palcos abertos', 'Certificado digital']::text[]),
  ('00000000-0000-4000-800c-000000000002', '00000000-0000-4000-8001-0000000007eb', 'Feira Normal · 2 dias', 'Feira', 2, 490, 4000, array['Acesso à feira de negócios', 'Plenária e palcos abertos', 'Certificado digital']::text[]),
  ('00000000-0000-4000-800c-000000000003', '00000000-0000-4000-8001-0000000007eb', 'VIP · 1 dia', 'VIP', 1, 990, 700, array['Tudo do ingresso Feira', 'Lounge VIP com open food', 'Lugar reservado na Plenária', 'Networking com palestrantes']::text[]),
  ('00000000-0000-4000-800c-000000000004', '00000000-0000-4000-8001-0000000007eb', 'VIP · 2 dias', 'VIP', 2, 1690, 600, array['Tudo do ingresso Feira', 'Lounge VIP com open food', 'Lugar reservado na Plenária', 'Networking com palestrantes', 'Kit exclusivo']::text[])
on conflict (id) do nothing;

insert into public.ticket_imports (id, event_id, file_name, imported_at, user_name, row_count, created, updated, duplicates, errors) values
  ('00000000-0000-4000-800d-000000000001', '00000000-0000-4000-8001-0000000007eb', 'sympla-pedidos-2026-12-01.csv', '2026-12-01T17:15:00-03:00', 'Ana Ribeiro', 1, 1, 0, 0, 0)
on conflict (id) do nothing;

insert into public.ticket_sales (id, event_id, order_code, buyer_name, email, category_id, quantity, amount, date, status, import_id) values
  ('00000000-0000-4000-800e-000000000001', '00000000-0000-4000-8001-0000000007eb', 'SYM-48210037', 'Gabriela Souza', 'gabriela.souza@exemplo.com', '00000000-0000-4000-800c-000000000002', 2, 980, '2026-11-28', 'aprovado', '00000000-0000-4000-800d-000000000001')
on conflict (id) do nothing;

insert into public.booths (id, event_id, code, sector, capacity, price, status, buyer, company, contact, sale_date, payment, notes) values
  ('00000000-0000-4000-800f-000000000001', '00000000-0000-4000-8001-0000000007eb', 'A1', 'Mezanino A', 12, 36000, 'vendido', 'Vértice Capital', 'Vértice Capital', 'Luana Prado', '2026-11-10', 'Pix', ''),
  ('00000000-0000-4000-800f-000000000002', '00000000-0000-4000-8001-0000000007eb', 'A2', 'Mezanino A', 12, 36000, 'disponivel', null, null, null, null, null, ''),
  ('00000000-0000-4000-800f-000000000003', '00000000-0000-4000-8001-0000000007eb', 'A3', 'Mezanino A', 12, 36000, 'disponivel', null, null, null, null, null, ''),
  ('00000000-0000-4000-800f-000000000004', '00000000-0000-4000-8001-0000000007eb', 'A4', 'Mezanino A', 16, 44000, 'disponivel', null, null, null, null, null, ''),
  ('00000000-0000-4000-800f-000000000005', '00000000-0000-4000-8001-0000000007eb', 'B1', 'Mezanino B', 10, 28000, 'disponivel', null, null, null, null, null, ''),
  ('00000000-0000-4000-800f-000000000006', '00000000-0000-4000-8001-0000000007eb', 'B2', 'Mezanino B', 10, 28000, 'disponivel', null, null, null, null, null, ''),
  ('00000000-0000-4000-800f-000000000007', '00000000-0000-4000-8001-0000000007eb', 'B3', 'Mezanino B', 10, 28000, 'disponivel', null, null, null, null, null, ''),
  ('00000000-0000-4000-800f-000000000008', '00000000-0000-4000-8001-0000000007eb', 'B4', 'Mezanino B', 10, 28000, 'disponivel', null, null, null, null, null, '')
on conflict (id) do nothing;

insert into public.tasks (id, event_id, title, description, owner, participants, category, priority, start_date, due, status, module, attachments, comments) values
  ('00000000-0000-4000-8010-000000000001', '00000000-0000-4000-8001-0000000007eb', 'Enviar briefing aos palestrantes confirmados', 'Formato, horário, palco e orientações de chegada.', 'Ana Ribeiro', '{}'::text[], 'Conteúdo', 'media', '2026-12-01', '2026-12-15', 'a-fazer', 'Palestrantes', 0, '[]'::jsonb)
on conflict (id) do nothing;

insert into public.notifications (id, event_id, kind, title, body, read, href) values
  ('00000000-0000-4000-8011-000000000001', '00000000-0000-4000-8001-0000000007eb', 'prazo', 'Prazo próximo', 'Enviar briefing aos palestrantes confirmados até 15/12.', false, '/tarefas')
on conflict (id) do nothing;

commit;
-- ---------- Só no ambiente local: login de demonstração (ana.ribeiro@exemplo.com / smart2027) ----------
-- O trigger on_auth_user_created liga este login ao perfil de mesmo e-mail.
do $$
declare uid uuid := gen_random_uuid();
begin
  if not exists (select 1 from auth.users where email = 'ana.ribeiro@exemplo.com') then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', 'ana.ribeiro@exemplo.com',
            crypt('smart2027', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', 'ana.ribeiro@exemplo.com', 'email_verified', true), 'email', now(), now(), now());
  end if;
end $$;
