"use client";
import { useDeferredValue, useRef, useState } from "react";
import { db, CURRENT_EVENT_ID } from "@/lib/data";
import { Alert, Button, CheckRow } from "@/components/ds/primitives";
import { FormSection, TextArea, TextField, UploadField } from "@/components/ds/fields";
import { Icon } from "@/components/ds/Icon";
import { LOGO_SVG } from "@/lib/art/logo-svg";
import { siteUrl } from "@/lib/urls";
import { useArt } from "@/lib/art/speaker-art";
import { checkPhoto, formatCpf, formatPhone, isCpf, isEmail, isPhone, PHOTO_RULES, SPEAKER_LIMITS as L } from "@/lib/validation";

/**
 * Formulário "Seja palestrante" (PRD 7.1, revisto na 2.6).
 * Rota PÚBLICA do backoffice (admin.smartsummit.com.br/seja-palestrante): não pede login, fica fora do menu
 * e grava direto em Palestrantes como "Cadastro recebido", origem "Formulário público".
 * Não é inscrição aberta: o link é enviado pelo time para os palestrantes preencherem os dados.
 * Usa os componentes de formulário do Design System do backoffice.
 */
type Form = { fullName: string; name: string; role: string; company: string; bio: string; cpf: string; email: string; phone: string; consent: boolean };
const EMPTY: Form = { fullName: "", name: "", role: "", company: "", bio: "", cpf: "", email: "", phone: "", consent: false };
const ORDER = ["fullName", "name", "photo", "role", "company", "bio", "cpf", "email", "phone", "consent"] as const;
const LOGO = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(LOGO_SVG);

function validate(f: Form, photo: string | null): Record<string, string> {
  const e: Record<string, string> = {};
  if (f.fullName.trim().split(/\s+/).length < 2) e.fullName = "Escreva nome e sobrenome.";
  if (!f.name.trim()) e.name = "Escreva o nome que vai aparecer no site.";
  if (!photo) e.photo = "Envie uma foto para o site.";
  if (!f.role.trim()) e.role = "Informe o seu cargo.";
  if (!f.company.trim()) e.company = "Informe a empresa (ou “Independente”).";
  if (f.bio.trim().length < L.bioMin) e.bio = `Escreva uma mini bio com pelo menos ${L.bioMin} caracteres.`;
  if (!isCpf(f.cpf)) e.cpf = "CPF inválido. Confira os números.";
  if (!isEmail(f.email)) e.email = "E-mail inválido. Use o formato nome@empresa.com.";
  if (!isPhone(f.phone)) e.phone = "Telefone inválido. Use DDD + número.";
  if (!f.consent) e.consent = "Para enviar, autorize o uso dos dados.";
  return e;
}

/** Silhueta quadrada no lugar da foto, enquanto a pessoa não envia a dela (serve também para desenhar a arte). */
const PLACEHOLDER = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800"><rect width="800" height="800" fill="#2c2f6b"/>' +
  '<circle cx="400" cy="320" r="140" fill="#5a5f9e"/><path d="M150 800c0-150 112-250 250-250s250 100 250 250z" fill="#5a5f9e"/></svg>');

/** Pré-visualização ao vivo (sempre visível): card da página Palestrantes do site e a arte principal de divulgação (feed). */
function PhotoPreview({ photo, name, role, company, cropped }: { photo: string | null; name: string; role: string; company: string; cropped: boolean }) {
  const n = name.trim() || "Seu nome", r = role.trim() || "Seu cargo", c = company.trim();
  const src = photo ?? PLACEHOLDER;
  // adia o redesenho da arte enquanto a pessoa digita
  const input = useDeferredValue({ kind: "feed" as const, name: n, role: r, company: c, category: "Palestrante", photo: src });
  const art = useArt(input, 0.4);
  return (
    <div className="s2 pub__prev" aria-live="polite">
      <div className="pub__prev-h">
        <b className="ds-text-backoffice-label-md"><Icon name="eye" size={16} />Veja como você vai aparecer</b>
        <span className={`ds-text-backoffice-body-sm ${cropped ? "pub__prev-warn" : "muted"}`}>{!photo
          ? "Envie a sua foto para ver como ela fica. Nome, cargo e empresa aparecem aqui conforme você preenche."
          : cropped
            ? "A sua foto não é quadrada: no site e nas artes ela é cortada ao centro, como abaixo. Confira se o rosto aparece inteiro; se não, envie outra foto."
            : "Confira se o rosto aparece inteiro. Se não ficou bom, envie outra foto."}</span>
      </div>
      <div className="pub__prev-grid">
        <figure className="pub__prev-item">
          <div className="pub__spk" aria-hidden>
            <div className="pub__spk-ph"><img src={src} alt="" /></div>
            <div className="pub__spk-tx"><span className="pub__spk-n">{n}</span><span className="pub__spk-r">{r}</span>{c && <span className="pub__spk-r">{`na ${c}`}</span>}</div>
          </div>
          <figcaption className="ds-text-backoffice-body-sm muted">No site, em Palestrantes</figcaption>
        </figure>
        <figure className="pub__prev-item">
          <div className="pub__art">{art ? <img src={art} alt={`Prévia da arte de divulgação de ${n}`} /> : <span className="ds-text-backoffice-body-sm muted">Montando a arte…</span>}</div>
          <figcaption className="ds-text-backoffice-body-sm muted">Arte de divulgação (feed do Instagram)</figcaption>
        </figure>
      </div>
    </div>
  );
}

export function SpeakerSignupPublic() {
  const [f, setF] = useState<Form>(EMPTY);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [cropped, setCropped] = useState(false); // foto não quadrada: é cortada ao centro
  const [err, setErr] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ protocol: string; dup: boolean } | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const hp = useRef<HTMLInputElement>(null); // honeypot anti-spam

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    const next = { ...f, [k]: v };
    setF(next);
    if (tried) setErr(validate(next, photo));
  };
  const onPhoto = async (file: File) => {
    try {
      const r = await checkPhoto(file);
      setPhoto(r.url); setPhotoName(file.name); setPhotoFile(file);
      setCropped(Math.abs(r.w - r.h) > Math.max(r.w, r.h) * 0.01);
      setErr((p) => { const { photo: _x, ...rest } = p; return rest; });
    } catch (m) {
      setErr((p) => ({ ...p, photo: String(m) }));
    }
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setTried(true);
    const e = validate(f, photo);
    setErr(e);
    if (Object.keys(e).length) { top.current?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (hp.current?.value) return; // robô
    setSending(true);
    try {
      // foto vai para o Storage (pasta de envios do formulário) e o cadastro, pela função pública do banco
      const photoUrl = photoFile ? await db.uploadFile("speaker-photos", photoFile, "applications") : undefined;
      const r = await db.submitSpeakerApplication({ eventId: CURRENT_EVENT_ID, fullName: f.fullName, name: f.name, role: f.role, company: f.company, bio: f.bio, cpf: formatCpf(f.cpf), email: f.email, whatsapp: f.phone, photoUrl });
      setDone(r);
    } catch {
      setErr({ form: "Não deu para enviar agora. Confira a conexão e tente de novo em instantes." });
    }
    setSending(false);
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const reset = () => { setF(EMPTY); setPhoto(null); setPhotoFile(null); setPhotoName(""); setCropped(false); setErr({}); setTried(false); setDone(null); };
  const errs = ORDER.filter((k) => err[k]);

  return (
    <div className="pub">
      <header className="pub__bar">
        <a href={siteUrl("/")} className="pub__logo" aria-label="SmartSummit 2027, site do evento"><img src={LOGO} alt="SmartSummit 2027 · 10 anos" /></a>
        <a href={siteUrl("/")} className="pub__site ds-text-backoffice-label-md">Site do evento<Icon name="arrow-up-right" size={16} /></a>
      </header>

      <div className="pub__hero">
        <div className="pub__in">
          <span className="pub__eyebrow ds-text-backoffice-label-md">SmartSummit 2027 · 4 e 5 de março · ExpoRio</span>
          <h1 className="pub__title">Cadastro de Palestrante</h1>
          <p className="pub__lead ds-text-backoffice-body-lg">Preencha seus dados de palestrante. As informações vão direto para o time do SmartSummit organizar a sua participação: página no site, artes de divulgação e programação.</p>
          <ol className="pub__steps" aria-label="Como funciona">
            {([["pencil-simple", "Você preenche o cadastro", "Leva uns 5 minutos. Tenha à mão uma foto e uma mini bio."], ["eye", "O time confere os dados", "Revisamos as informações e preparamos sua página e as artes."], ["paper-plane-tilt", "Seguimos com os detalhes", "Você recebe por e-mail formato, palco e data da sua participação."]] as const).map(([ic, t, p], i) => (
              <li key={t}><span className="pub__n">{i + 1}</span><div><b className="ds-text-backoffice-label-md"><Icon name={ic} size={16} />{t}</b><span className="ds-text-backoffice-body-sm">{p}</span></div></li>
            ))}
          </ol>
        </div>
      </div>

      <main className="pub__main" ref={top}>
        {done ? (
          <div className="pub__card pub__done" role="status">
            <span className="pub__done-ic"><Icon name="check-circle" size={32} /></span>
            <h2 className="ds-text-backoffice-heading-xl">Cadastro enviado</h2>
            <p className="ds-text-backoffice-body-lg">Obrigado, {f.name.split(" ")[0]}! O time do SmartSummit 2027 vai conferir os seus dados e falar com você pelo e-mail <b>{f.email}</b>.</p>
            <p className="pub__proto ds-text-backoffice-body-md">Protocolo <b>{done.protocol}</b></p>
            {done.dup && <Alert tone="info" title="Já tínhamos um cadastro com esse e-mail">Juntamos este envio ao cadastro existente.</Alert>}
            <div className="row-g">
              <Button variant="primary" icon="arrow-up-right" href={siteUrl("/")}>Ir para o site do evento</Button>
              <Button onClick={reset}>Enviar outro cadastro</Button>
            </div>
          </div>
        ) : (
          <form className="pub__card" onSubmit={submit} noValidate>
            {err.form && <Alert tone="critical" title={err.form} />}
            {tried && errs.length > 0 && (
              <Alert tone="critical" title={`Faltam ${errs.length} ${errs.length === 1 ? "ajuste" : "ajustes"} para enviar`}>{errs.map((k) => err[k]).join(" ")}</Alert>
            )}
            <FormSection title="Como você aparece no site">
              <div className="fgrid fgrid--2">
                <TextField className="s2" label="Nome completo" value={f.fullName} maxLength={L.fullName} autoComplete="name" onChange={(v) => set("fullName", v)} error={err.fullName} help={`${f.fullName.length}/${L.fullName}`} />
                <TextField label="Nome para exibição no site" value={f.name} maxLength={L.name} placeholder="Ex.: Ana Lima" onChange={(v) => set("name", v)} error={err.name} help={`${f.name.length}/${L.name} · nos cards e na programação`} />
                <TextField label="Cargo" value={f.role} maxLength={L.role} autoComplete="organization-title" onChange={(v) => set("role", v)} error={err.role} help={`${f.role.length}/${L.role}`} />
                <TextField className="s2" label="Empresa" value={f.company} maxLength={L.company} autoComplete="organization" onChange={(v) => set("company", v)} error={err.company} help={`${f.company.length}/${L.company}`} />
                <div className="s2 pub__photorow">
                  <div className="pub__photo">{photo ? <img src={photo} alt="Pré-visualização da foto enviada" /> : <span aria-hidden><Icon name="user" size={32} /></span>}</div>
                  <div className="grow">
                    <UploadField label="Foto para o site" accept={PHOTO_RULES.types.join(",")} fileName={photoName} onPick={onPhoto} error={err.photo}
                      help={`JPG, PNG ou WebP, até ${PHOTO_RULES.maxMB} MB, mínimo ${PHOTO_RULES.minPx} × ${PHOTO_RULES.minPx} px. De preferência quadrada: se não for, ela é cortada ao centro.`} />
                  </div>
                </div>
                <PhotoPreview photo={photo} name={f.name} role={f.role} company={f.company} cropped={cropped} />
                <TextArea className="s2" label="Mini bio" value={f.bio} onChange={(v) => set("bio", v)} max={L.bio} rows={5} error={err.bio}
                  placeholder="Quem você é, o que faz hoje e sobre o que gostaria de falar no SmartSummit."
                  help={`De ${L.bioMin} a ${L.bio} caracteres. Escreva em terceira pessoa, como vai aparecer no site.`} />
              </div>
            </FormSection>
            <FormSection title="Seus dados de contato" description="Esses dados não aparecem no site. Só a equipe do evento tem acesso.">
              <div className="fgrid fgrid--2">
                <TextField label="CPF" value={f.cpf} inputMode="numeric" placeholder="000.000.000-00" maxLength={14} onChange={(v) => set("cpf", formatCpf(v))} error={err.cpf} />
                <TextField label="Telefone para contato" type="tel" value={f.phone} autoComplete="tel" inputMode="tel" placeholder="(21) 90000-0000" maxLength={15} onChange={(v) => set("phone", formatPhone(v))} error={err.phone} />
                <TextField className="s2" label="E-mail" type="email" value={f.email} maxLength={L.email} autoComplete="email" placeholder="nome@empresa.com" onChange={(v) => set("email", v)} error={err.email} />
              </div>
            </FormSection>
            <input ref={hp} type="text" name="website" tabIndex={-1} autoComplete="off" className="sr" aria-hidden />
            <div className={`pub__consent ${err.consent ? "is-error" : ""}`}>
              <CheckRow checked={f.consent} onChange={(v) => set("consent", v)} label="Autorizo o uso dos meus dados"
                description="Para a avaliação da curadoria e, se eu for confirmado, para a divulgação do evento, conforme a LGPD." />
              {err.consent && <span className="ds-text-backoffice-body-sm pub__err"><Icon name="warning-circle" size={16} />{err.consent}</span>}
            </div>
            <div className="pub__submit">
              <Button variant="primary" type="submit" loading={sending} icon="paper-plane-tilt">Enviar cadastro</Button>
              <span className="ds-text-backoffice-body-sm muted">Você recebe um número de protocolo na hora.</span>
            </div>
          </form>
        )}
      </main>
      <footer className="pub__foot ds-text-backoffice-body-sm">SmartSummit 2027 · Realização InvestSmart · <a href={siteUrl("/")}>smartsummit.com.br</a></footer>
    </div>
  );
}
