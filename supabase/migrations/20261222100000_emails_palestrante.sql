-- Registro dos e-mails enviados ao palestrante: {kit?: {at, by, to}, cupons?: {at, by, to, codes}}
-- Fica fora da view public_speakers.
alter table public.speakers add column if not exists emails jsonb not null default '{}'::jsonb;
