-- Permissões explícitas para a API do Supabase (Data API / supabase-js).
-- Desde 30/05/2026, projetos novos do Supabase não dão mais acesso automático às tabelas criadas
-- no schema public: sem GRANT, a API responde "permission denied for table ...".
-- Os GRANTs só abrem a porta; quem vê e altera o quê continua decidido pelas regras de RLS.

grant usage on schema public to anon, authenticated, service_role;

-- Equipe logada (backoffice): leitura e escrita, filtradas pela RLS (edição + perfil)
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Servidor (secret key): acesso total, usado só no backoffice (convite de usuário)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Visitante do site: só leitura, e só das tabelas que têm regra pública
grant select on public.events, public.tracks, public.stages, public.talks, public.talk_speakers,
                public.sessions, public.sponsor_categories, public.ticket_categories to anon;

-- Views públicas: só leitura para todos (o "all tables" acima incluiria escrita nas views)
revoke all on public.public_speakers, public.public_sponsors from public, anon, authenticated;
grant select on public.public_speakers, public.public_sponsors to anon, authenticated;
