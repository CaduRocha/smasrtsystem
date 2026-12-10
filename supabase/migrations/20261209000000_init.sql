-- =====================================================================================
-- SmartSummit · esquema inicial (PRD v2.6, seção 20)
-- Postgres 15 / Supabase. Rode com `npx supabase db push` (produção) ou `npx supabase db reset` (local).
--
-- Princípios
--   * Todo dado operacional tem event_id (uma edição por usuário; RLS por edição).
--   * Permissões por módulo e ação ficam no perfil (roles.permissions) e valem no banco (RLS),
--     não só na interface.
--   * Visitantes (site público, anon) leem só conteúdo publicado, por VIEWS sem dados pessoais
--     (public_speakers, public_sponsors). CPF, e-mail, telefone e cortesias nunca saem para o anon.
--   * O formulário público "Seja palestrante" grava por uma função (submit_speaker_application),
--     sem dar leitura nenhuma ao anon.
--   * Objetos de valor pequenos e sempre lidos junto com o dono ficam em jsonb
--     (artes e cupons do palestrante, arquivos/histórico do patrocinador, comentários de tarefa).
-- =====================================================================================

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ---------- utilitário: updated_at ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- =====================================================================================
-- Edições, perfis e usuários
-- =====================================================================================
create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  year int not null,
  slug text not null unique,
  description text not null default '',
  start_date date not null,
  end_date date not null,
  venue text not null default '',
  address text not null default '',
  city text not null default '',
  state text not null default '',
  status text not null default 'planejamento' check (status in ('planejamento','vendas-abertas','realizado','arquivado')),
  site_url text not null default '',
  sympla_url text not null default '',
  notes text,
  ticket_goal int not null default 0,
  revenue_goal numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  system boolean not null default false,
  permissions jsonb not null default '{}'::jsonb, -- { "palestrantes": ["ver","criar",...], ... }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Usuários do backoffice (o "AppUser" do app). auth_user_id liga ao Supabase Auth quando a pessoa entra pela 1ª vez.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  status text not null default 'convidado' check (status in ('ativo','convidado','inativo')),
  role_id uuid not null references public.roles(id),
  event_id uuid not null references public.events(id),
  theme text not null default 'light' check (theme in ('light','dark','system')),
  last_access_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles (lower(email));

-- =====================================================================================
-- Conteúdo
-- =====================================================================================
create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text not null default '',
  color int not null default 1 check (color between 1 and 8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

create table public.stages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  description text not null default '',
  location text not null default '',
  capacity int not null default 0 check (capacity >= 0),
  status text not null default 'ativo' check (status in ('ativo','inativo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

create table public.speakers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  full_name text not null check (char_length(full_name) <= 120),
  name text not null check (char_length(name) <= 40),
  role text not null default '' check (char_length(role) <= 80),
  company text not null default '' check (char_length(company) <= 80),
  bio text not null default '' check (char_length(bio) <= 500),
  photo_seed int not null default 0,
  photo_url text,
  email text not null,
  cpf text not null default '',
  whatsapp text not null default '',
  category text not null default 'Palestrante' check (category in ('Top Speaker','Palestrante','Mediador')),
  source text not null default 'manual' check (source in ('site','manual','importacao')),
  submitted_at timestamp, -- hora local do evento (America/Sao_Paulo) do envio pelo formulário público
  internal_notes text not null default '',
  status text not null default 'convidado' check (status in ('pre-cadastro','em-analise','convidado','em-negociacao','confirmado','recusou')),
  published boolean not null default false,
  featured boolean not null default false,
  assets jsonb not null default '[]'::jsonb,   -- [{kind, status, mode, url?, fileName?, by?, at?}]
  coupons jsonb not null default '{}'::jsonb,  -- {free?: Coupon, friends?: Coupon}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index speakers_event_email_key on public.speakers (event_id, lower(email));
create index speakers_event_status_idx on public.speakers (event_id, status);

create table public.speaker_status_history (
  id bigint generated always as identity primary key,
  speaker_id uuid not null references public.speakers(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now()
);

create table public.sponsor_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  price numeric(14,2) not null default 0,
  slots int not null default 0,
  benefits text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, name)
);

create table public.sponsors (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  company text not null,
  cnpj text not null default '',
  contact_name text not null default '',
  email text not null default '',
  whatsapp text not null default '',
  sales_rep text not null default '',
  description text not null default '',
  notes text not null default '',
  category_id uuid references public.sponsor_categories(id) on delete set null,
  website text not null default '',
  value numeric(14,2) not null default 0,
  status text not null default 'prospeccao' check (status in ('prospeccao','negociacao','contrato-assinado','pago')),
  published boolean not null default false,
  logo_style int not null default 0,
  logo_url text,
  files jsonb not null default '[]'::jsonb,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.talks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  description text not null default '',
  theme text not null default '',
  track_id uuid references public.tracks(id) on delete set null,
  format text not null default 'Palestra',
  status text not null default 'rascunho' check (status in ('rascunho','confirmada','cancelada')),
  published boolean not null default false,
  stage_id uuid references public.stages(id) on delete set null,
  sponsor_id uuid references public.sponsors(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.talk_speakers (
  talk_id uuid not null references public.talks(id) on delete cascade,
  speaker_id uuid not null references public.speakers(id) on delete cascade,
  role text not null default 'palestrante' check (role in ('principal','palestrante','moderador')),
  position int not null default 0,
  primary key (talk_id, speaker_id)
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  talk_id uuid not null references public.talks(id) on delete cascade,
  stage_id uuid not null references public.stages(id) on delete restrict,
  date date not null,
  start_time time not null,
  end_time time not null,
  status text not null default 'a-confirmar' check (status in ('confirmada','a-confirmar','cancelada')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  -- PRD 10: duas sessões não podem ocupar o mesmo palco no mesmo horário (canceladas não contam)
  constraint sessions_no_overlap exclude using gist (
    stage_id with =,
    tsrange(date + start_time, date + end_time) with &&
  ) where (status <> 'cancelada')
);
create index sessions_event_date_idx on public.sessions (event_id, date);

-- =====================================================================================
-- Vendas
-- =====================================================================================
create table public.ticket_categories (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('Feira','VIP')),
  days int not null check (days in (1,2)),
  price numeric(10,2) not null default 0,
  capacity int not null default 0,
  perks text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ticket_imports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  file_name text not null,
  imported_at timestamptz not null default now(),
  user_name text not null default '',
  row_count int not null default 0,
  created int not null default 0,
  updated int not null default 0,
  duplicates int not null default 0,
  errors int not null default 0
);

create table public.ticket_sales (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  order_code text not null,
  buyer_name text not null default '',
  email text not null default '',
  category_id uuid references public.ticket_categories(id) on delete set null,
  quantity int not null default 1 check (quantity > 0),
  amount numeric(12,2) not null default 0,
  date date not null,
  status text not null default 'pendente' check (status in ('aprovado','pendente','cancelado')),
  coupon text,
  import_id uuid references public.ticket_imports(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, order_code) -- chave natural da importação Sympla (sem duplicidade)
);
create index ticket_sales_event_date_idx on public.ticket_sales (event_id, date);

create table public.booths (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  code text not null,
  sector text not null,
  capacity int not null default 0,
  price numeric(12,2) not null default 0,
  status text not null default 'disponivel' check (status in ('disponivel','reservado','vendido')),
  buyer text, company text, contact text,
  sale_date date,
  payment text check (payment in ('Pix','Boleto','Cartão','Transferência')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, code)
);

-- =====================================================================================
-- Operação
-- =====================================================================================
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  description text not null default '',
  owner text not null default '',
  participants text[] not null default '{}',
  category text not null default '',
  priority text not null default 'media' check (priority in ('baixa','media','alta','urgente')),
  start_date date,
  due date,
  status text not null default 'a-fazer' check (status in ('a-fazer','em-andamento','em-revisao','concluido','cancelado')),
  module text not null default '',
  attachments int not null default 0,
  comments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null default 'sistema' check (kind in ('tarefa','prazo','agenda','vendas','sistema')),
  title text not null,
  body text not null default '',
  read boolean not null default false,
  href text
);

-- Pedidos de proposta do site ("Seja patrocinador" e ofertas de ingressos). Nesta fase o CRM está fora:
-- o pedido fica guardado e vira notificação para a equipe da edição.
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null default 'patrocinio' check (kind in ('patrocinio','ingressos')),
  name text not null,
  company text not null default '',
  email text not null,
  phone text not null default '',
  interest text not null default '',
  message text not null default '',
  created_at timestamptz not null default now()
);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  event_id uuid references public.events(id) on delete cascade,
  user_id uuid references auth.users(id),
  table_name text not null,
  record_id uuid,
  action text not null,
  at timestamptz not null default now()
);

-- updated_at em todas as tabelas que têm a coluna
do $$
declare t text;
begin
  for t in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- =====================================================================================
-- Funções de acesso (SECURITY DEFINER: leem o perfil sem esbarrar no RLS)
-- =====================================================================================
create or replace function public.current_profile() returns public.profiles
language sql stable security definer set search_path = public as $$
  select * from public.profiles where auth_user_id = auth.uid() and status = 'ativo' limit 1
$$;

create or replace function public.current_event_id() returns uuid
language sql stable security definer set search_path = public as $$
  select event_id from public.profiles where auth_user_id = auth.uid() and status = 'ativo' limit 1
$$;

-- can('palestrantes','editar'): o perfil do usuário logado tem a ação no módulo?
create or replace function public.can(module text, action text default 'ver') returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (r.permissions -> module) ? action
    from public.profiles p join public.roles r on r.id = p.role_id
    where p.auth_user_id = auth.uid() and p.status = 'ativo'
    limit 1
  ), false)
$$;

-- Liga o login (auth.users) ao perfil com o mesmo e-mail e ativa o convite.
create or replace function public.link_profile_on_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
     set auth_user_id = new.id,
         status = case when status = 'convidado' then 'ativo' else status end
   where lower(email) = lower(new.email) and auth_user_id is null;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.link_profile_on_signup();

-- Último acesso (chamado pelo app depois do login)
create or replace function public.touch_last_access() returns void
language sql security definer set search_path = public as $$
  update public.profiles set last_access_at = now() where auth_user_id = auth.uid()
$$;

-- Histórico de status do palestrante (PRD 7.2)
create or replace function public.log_speaker_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.speaker_status_history (speaker_id, event_id, from_status, to_status, changed_by)
    values (new.id, new.event_id, case when tg_op = 'UPDATE' then old.status end, new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger speakers_status_history after insert or update of status on public.speakers
  for each row execute function public.log_speaker_status();

-- =====================================================================================
-- RLS
-- =====================================================================================
alter table public.events enable row level security;
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.stages enable row level security;
alter table public.speakers enable row level security;
alter table public.speaker_status_history enable row level security;
alter table public.sponsor_categories enable row level security;
alter table public.sponsors enable row level security;
alter table public.talks enable row level security;
alter table public.talk_speakers enable row level security;
alter table public.sessions enable row level security;
alter table public.ticket_categories enable row level security;
alter table public.ticket_imports enable row level security;
alter table public.ticket_sales enable row level security;
alter table public.booths enable row level security;
alter table public.tasks enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.leads enable row level security;

-- Política padrão do backoffice: mesma edição do usuário + permissão do módulo/ação.
create or replace function public._policy_event_module(tbl text, module text) returns void
language plpgsql as $$
begin
  execute format('create policy %I on public.%I for select to authenticated using (event_id = public.current_event_id() and public.can(%L,''ver''))', tbl || '_select', tbl, module);
  execute format('create policy %I on public.%I for insert to authenticated with check (event_id = public.current_event_id() and (public.can(%L,''criar'') or public.can(%L,''importar'')))', tbl || '_insert', tbl, module, module);
  execute format('create policy %I on public.%I for update to authenticated using (event_id = public.current_event_id() and (public.can(%L,''editar'') or public.can(%L,''publicar'') or public.can(%L,''importar''))) with check (event_id = public.current_event_id())', tbl || '_update', tbl, module, module, module);
  execute format('create policy %I on public.%I for delete to authenticated using (event_id = public.current_event_id() and public.can(%L,''excluir''))', tbl || '_delete', tbl, module);
end $$;

select public._policy_event_module('tracks', 'palestras');
select public._policy_event_module('stages', 'palcos');
select public._policy_event_module('speakers', 'palestrantes');
select public._policy_event_module('sponsor_categories', 'patrocinadores');
select public._policy_event_module('sponsors', 'patrocinadores');
select public._policy_event_module('talks', 'palestras');
select public._policy_event_module('sessions', 'programacao');
select public._policy_event_module('ticket_categories', 'ingressos');
select public._policy_event_module('ticket_imports', 'ingressos');
select public._policy_event_module('ticket_sales', 'ingressos');
select public._policy_event_module('booths', 'camarotes');
select public._policy_event_module('tasks', 'tarefas');
drop function public._policy_event_module(text, text);

-- A programação também edita a palestra (PRD 8, 2.2): quem edita programação pode atualizar palestras.
create policy talks_update_from_schedule on public.talks for update to authenticated
  using (event_id = public.current_event_id() and public.can('programacao','editar'))
  with check (event_id = public.current_event_id());
create policy talks_select_from_schedule on public.talks for select to authenticated
  using (event_id = public.current_event_id() and public.can('programacao','ver'));

-- talk_speakers segue a palestra
create policy talk_speakers_rw on public.talk_speakers for all to authenticated
  using (exists (select 1 from public.talks t where t.id = talk_id and t.event_id = public.current_event_id()
                 and (public.can('palestras','ver') or public.can('programacao','ver'))))
  with check (exists (select 1 from public.talks t where t.id = talk_id and t.event_id = public.current_event_id()
                 and public.can('palestras','editar')));

create policy speaker_history_select on public.speaker_status_history for select to authenticated
  using (event_id = public.current_event_id() and public.can('palestrantes','ver'));

create policy leads_select on public.leads for select to authenticated
  using (event_id = public.current_event_id() and (public.can('patrocinadores','ver') or public.can('ingressos','ver')));

-- Notificações: qualquer usuário ativo da edição
create policy notifications_rw on public.notifications for all to authenticated
  using (event_id = public.current_event_id()) with check (event_id = public.current_event_id());

-- Edições: leitura para toda a equipe (seletor de edição); escrita com o módulo "eventos"
create policy events_select_team on public.events for select to authenticated using (public.current_event_id() is not null);
create policy events_insert on public.events for insert to authenticated with check (public.can('eventos','criar'));
create policy events_update on public.events for update to authenticated using (public.can('eventos','editar'));
create policy events_delete on public.events for delete to authenticated using (public.can('eventos','excluir'));

-- Perfis de acesso e usuários
create policy roles_select on public.roles for select to authenticated using (public.current_event_id() is not null);
create policy roles_write on public.roles for all to authenticated using (public.can('usuarios','editar')) with check (public.can('usuarios','editar'));
create policy profiles_select_self on public.profiles for select to authenticated using (auth_user_id = auth.uid());
create policy profiles_select_admin on public.profiles for select to authenticated using (event_id = public.current_event_id() and public.can('usuarios','ver'));
create policy profiles_write_admin on public.profiles for all to authenticated
  using (event_id = public.current_event_id() and (public.can('usuarios','editar') or public.can('usuarios','criar')))
  with check (event_id = public.current_event_id() and (public.can('usuarios','editar') or public.can('usuarios','criar')));
-- (sem política de autoedição: o usuário não pode mudar o próprio perfil/edição; último acesso via touch_last_access)

create policy activity_logs_select on public.activity_logs for select to authenticated using (event_id = public.current_event_id() and public.can('usuarios','ver'));

-- ---------- Site público (anon): só leitura do que está publicado ----------
create policy events_public on public.events for select to anon using (true);
create policy tracks_public on public.tracks for select to anon using (true);
create policy stages_public on public.stages for select to anon using (status = 'ativo');
create policy talks_public on public.talks for select to anon using (published and status <> 'cancelada');
create policy talk_speakers_public on public.talk_speakers for select to anon
  using (exists (select 1 from public.talks t where t.id = talk_id and t.published));
create policy sessions_public on public.sessions for select to anon
  using (status <> 'cancelada' and exists (select 1 from public.talks t where t.id = talk_id and t.published));
create policy sponsor_categories_public on public.sponsor_categories for select to anon using (true);
create policy ticket_categories_public on public.ticket_categories for select to anon using (true);
-- speakers e sponsors: o anon NÃO lê as tabelas (CPF, e-mail, telefone, valores). Usa as views abaixo.

create view public.public_speakers with (security_invoker = false) as
  select id, event_id, name, role, company, bio, photo_seed, photo_url, category, status, published, featured, created_at,
         -- só artes aprovadas e só o cupom dos amigos já ativo na Sympla (a cortesia nunca sai)
         coalesce((select jsonb_agg(a) from jsonb_array_elements(assets) a where a->>'status' = 'aprovada'), '[]'::jsonb) as assets,
         case when coupons->'friends'->>'status' = 'ativo' then jsonb_build_object('friends', coupons->'friends') else '{}'::jsonb end as coupons
    from public.speakers
   where status = 'confirmado';

create view public.public_sponsors with (security_invoker = false) as
  select id, event_id, company, description, category_id, website, logo_style, logo_url, published, created_at
    from public.sponsors
   where published;

-- views rodam como dono (ignoram RLS): só leitura, nunca escrita
revoke all on public.public_speakers, public.public_sponsors from public, anon, authenticated;
grant select on public.public_speakers, public.public_sponsors to anon, authenticated;

-- ---------- Formulário público "Seja palestrante" (PRD 7.1) ----------
-- Grava o pré-cadastro sem dar leitura ao anon. Se e-mail ou CPF já existem na edição,
-- não duplica: anota o novo envio no cadastro existente.
create or replace function public.submit_speaker_application(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  ev uuid := (p->>'eventId')::uuid;
  digits text := regexp_replace(coalesce(p->>'cpf',''), '\D', '', 'g');
  now_local timestamp := (now() at time zone 'America/Sao_Paulo');
  stamp text := to_char(now_local, 'YYYY-MM-DD HH24:MI');
  protocol text := 'SS27-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  dup uuid;
begin
  if ev is null or not exists (select 1 from events where id = ev) then raise exception 'Edição inválida'; end if;
  if coalesce(trim(p->>'fullName'),'') = '' or coalesce(trim(p->>'name'),'') = '' or coalesce(trim(p->>'email'),'') = '' then
    raise exception 'Campos obrigatórios ausentes';
  end if;
  if (p->>'email') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido'; end if;
  if length(digits) <> 11 then raise exception 'CPF inválido'; end if;
  if char_length(coalesce(p->>'bio','')) < 50 then raise exception 'Mini bio muito curta'; end if;

  select id into dup from speakers
   where event_id = ev and (lower(email) = lower(p->>'email') or regexp_replace(cpf, '\D', '', 'g') = digits)
   limit 1;

  if dup is not null then
    update speakers set internal_notes = trim(both E'\n' from internal_notes || E'\n' ||
      format('Novo envio pelo formulário público em %s (protocolo %s). Conferir dados.', stamp, protocol))
     where id = dup;
    return jsonb_build_object('protocol', protocol, 'dup', true);
  end if;

  insert into speakers (event_id, full_name, name, role, company, bio, photo_seed, photo_url, email, cpf, whatsapp,
                        category, source, submitted_at, internal_notes, status, published, featured, assets, coupons)
  values (ev, left(trim(p->>'fullName'),120), left(trim(p->>'name'),40), left(trim(p->>'role'),80), left(trim(p->>'company'),80),
          left(trim(p->>'bio'),500), (random()*30)::int, nullif(p->>'photoUrl',''), trim(p->>'email'), coalesce(p->>'cpf',''),
          coalesce(p->>'whatsapp',''), 'Palestrante', 'site', now_local,
          format('Protocolo %s. Consentimento LGPD registrado em %s.', protocol, stamp), 'pre-cadastro', false, false,
          '[{"kind":"feed","status":"pendente","mode":"auto"},{"kind":"stories","status":"pendente","mode":"auto"},{"kind":"site","status":"pendente","mode":"auto"}]'::jsonb,
          '{}'::jsonb);
  return jsonb_build_object('protocol', protocol, 'dup', false);
end $$;
revoke all on function public.submit_speaker_application(jsonb) from public;
grant execute on function public.submit_speaker_application(jsonb) to anon, authenticated;

-- Formulário "Seja patrocinador" do site: grava o pedido e avisa a equipe (notificação no backoffice).
create or replace function public.submit_lead(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare ev uuid := (p->>'eventId')::uuid;
begin
  if ev is null or not exists (select 1 from events where id = ev) then raise exception 'Edição inválida'; end if;
  if coalesce(trim(p->>'name'),'') = '' or (p->>'email') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Dados inválidos'; end if;
  insert into leads (event_id, kind, name, company, email, phone, interest, message)
  values (ev, coalesce(nullif(p->>'kind',''),'patrocinio'), left(trim(p->>'name'),120), left(coalesce(p->>'company',''),120), left(trim(p->>'email'),254),
          left(coalesce(p->>'phone',''),30), left(coalesce(p->>'interest',''),80), left(coalesce(p->>'message',''),2000));
  insert into notifications (event_id, kind, title, body, href)
  values (ev, 'sistema',
          case when p->>'kind' = 'ingressos' then 'Pedido de proposta de ingressos' else 'Novo interesse em patrocínio' end,
          format('%s (%s) · %s · %s', trim(p->>'name'), coalesce(nullif(p->>'company',''),'sem empresa'), coalesce(nullif(p->>'interest',''),'sem cota definida'), trim(p->>'email')),
          '/patrocinadores');
end $$;
revoke all on function public.submit_lead(jsonb) from public;
grant execute on function public.submit_lead(jsonb) to anon, authenticated;

-- Funções internas: só usuários logados
revoke all on function public.current_profile(), public.current_event_id(), public.can(text, text), public.touch_last_access() from public, anon;
grant execute on function public.current_profile(), public.current_event_id(), public.can(text, text), public.touch_last_access() to authenticated;

-- =====================================================================================
-- Storage
--   speaker-photos: fotos enviadas no formulário público e no backoffice (leitura pública,
--                   pois a foto vai para o site e para as artes; nomes aleatórios).
--   speaker-art:    artes substituídas por arquivo pelo marketing.
-- =====================================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('speaker-photos', 'speaker-photos', true, 5242880, array['image/jpeg','image/png','image/webp']),
       ('speaker-art', 'speaker-art', true, 10485760, array['image/jpeg','image/png','image/webp']),
       ('sponsor-logos', 'sponsor-logos', true, 5242880, array['image/svg+xml','image/png']),
       ('sponsor-files', 'sponsor-files', false, 20971520, null)  -- contratos, manuais: privado (link assinado)
on conflict (id) do nothing;

create policy speaker_photos_anon_upload on storage.objects for insert to anon
  with check (bucket_id = 'speaker-photos' and (storage.foldername(name))[1] = 'applications');
create policy speaker_photos_team_write on storage.objects for insert to authenticated
  with check (bucket_id in ('speaker-photos','speaker-art') and public.can('palestrantes','editar'));
create policy speaker_photos_team_update on storage.objects for update to authenticated
  using (bucket_id in ('speaker-photos','speaker-art') and public.can('palestrantes','editar'));
create policy speaker_photos_team_delete on storage.objects for delete to authenticated
  using (bucket_id in ('speaker-photos','speaker-art') and public.can('palestrantes','excluir'));
create policy sponsor_files_write on storage.objects for insert to authenticated
  with check (bucket_id in ('sponsor-logos','sponsor-files') and public.can('patrocinadores','editar'));
create policy sponsor_files_read on storage.objects for select to authenticated
  using (bucket_id = 'sponsor-files' and public.can('patrocinadores','ver'));
create policy sponsor_files_delete on storage.objects for delete to authenticated
  using (bucket_id in ('sponsor-logos','sponsor-files') and public.can('patrocinadores','excluir'));
