-- Formulário público "Seja palestrante": CPF repetido não bloqueia mais o cadastro.
-- Antes, e-mail OU CPF já existentes na edição faziam o envio virar só uma nota no cadastro antigo,
-- e o palestrante novo não aparecia no admin. Agora:
--   * e-mail repetido continua juntando ao cadastro existente (o índice único por e-mail exige);
--   * CPF repetido cria o cadastro normalmente, anota a duplicidade nas observações internas
--     e avisa a equipe por notificação. O admin marca os dois cadastros como "CPF duplicado".
create or replace function public.submit_speaker_application(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  ev uuid := (p->>'eventId')::uuid;
  digits text := regexp_replace(coalesce(p->>'cpf',''), '\D', '', 'g');
  now_local timestamp := (now() at time zone 'America/Sao_Paulo');
  stamp text := to_char(now_local, 'YYYY-MM-DD HH24:MI');
  protocol text := 'SS27-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  dup uuid;
  cpf_names text;
  notes text;
begin
  if ev is null or not exists (select 1 from events where id = ev) then raise exception 'Edição inválida'; end if;
  if coalesce(trim(p->>'fullName'),'') = '' or coalesce(trim(p->>'name'),'') = '' or coalesce(trim(p->>'email'),'') = '' then
    raise exception 'Campos obrigatórios ausentes';
  end if;
  if (p->>'email') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'E-mail inválido'; end if;
  if length(digits) <> 11 then raise exception 'CPF inválido'; end if;
  if char_length(coalesce(p->>'bio','')) < 50 then raise exception 'Mini bio muito curta'; end if;

  -- Mesmo e-mail: junta ao cadastro existente
  select id into dup from speakers where event_id = ev and lower(email) = lower(trim(p->>'email')) limit 1;
  if dup is not null then
    update speakers set internal_notes = trim(both E'\n' from internal_notes || E'\n' ||
      format('Novo envio pelo formulário público em %s (protocolo %s). Conferir dados.', stamp, protocol))
     where id = dup;
    return jsonb_build_object('protocol', protocol, 'dup', true);
  end if;

  -- Mesmo CPF com outro e-mail: cadastra e sinaliza
  select string_agg(format('%s (%s)', name, email), ', ') into cpf_names
    from speakers where event_id = ev and regexp_replace(cpf, '\D', '', 'g') = digits;

  notes := format('Protocolo %s. Consentimento LGPD registrado em %s.', protocol, stamp);
  if cpf_names is not null then
    notes := notes || E'\n' || format('Atenção: CPF já usado no cadastro de %s. Conferir duplicidade.', cpf_names);
  end if;

  insert into speakers (event_id, full_name, name, role, company, bio, photo_seed, photo_url, email, cpf, whatsapp,
                        category, source, submitted_at, internal_notes, status, published, featured, assets, coupons)
  values (ev, left(trim(p->>'fullName'),120), left(trim(p->>'name'),40), left(trim(p->>'role'),80), left(trim(p->>'company'),80),
          left(trim(p->>'bio'),500), (random()*30)::int, nullif(p->>'photoUrl',''), trim(p->>'email'), coalesce(p->>'cpf',''),
          coalesce(p->>'whatsapp',''), 'Palestrante', 'site', now_local, notes, 'pre-cadastro', false, false,
          '[{"kind":"feed","status":"pendente","mode":"auto"},{"kind":"stories","status":"pendente","mode":"auto"},{"kind":"site","status":"pendente","mode":"auto"}]'::jsonb,
          '{}'::jsonb);

  if cpf_names is not null then
    insert into notifications (event_id, kind, title, body, href)
    values (ev, 'sistema', 'Cadastro de palestrante com CPF duplicado',
            format('%s enviou o formulário com um CPF já usado por %s.', left(trim(p->>'name'),40), cpf_names),
            '/palestrantes');
  end if;

  return jsonb_build_object('protocol', protocol, 'dup', false);
end $$;
revoke all on function public.submit_speaker_application(jsonb) from public;
grant execute on function public.submit_speaker_application(jsonb) to anon, authenticated;
