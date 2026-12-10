-- Tags livres da palestra, criadas no próprio cadastro (PRD 2.7, seção 8).
alter table public.talks add column if not exists tags text[] not null default '{}';
create index if not exists talks_tags_idx on public.talks using gin (tags);
