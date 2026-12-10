"use client";
import { useEffect, useState } from "react";
import type { AssetKind, Speaker } from "@/lib/data/types";
import { artFileName, artInput, downloadArt, shareArt, useArt } from "@/lib/art/speaker-art";
import { Portrait } from "@/components/art";
import { SIcon } from "./ui";

type Agenda = { title: string; format: string; date?: string; start?: string; stage?: string }[];
const KINDS: { kind: AssetKind; label: string; hint: string; ratio: string }[] = [
  { kind: "feed", label: "Feed", hint: "Instagram e LinkedIn · 1080 × 1350", ratio: "4 / 5" },
  { kind: "stories", label: "Stories", hint: "Instagram e WhatsApp · 1080 × 1920", ratio: "9 / 16" },
  { kind: "site", label: "Quadrada", hint: "Posts e perfis · 1200 × 1200", ratio: "1 / 1" },
];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const fmtDate = (iso?: string, hhmm?: string) => (iso ? `${Number(iso.slice(8, 10))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]}${hhmm ? ` · ${hhmm}` : ""}` : "Data e horário em breve");

function Art({ s, kind, label, hint, ratio, talk, onDone }: { s: Speaker; kind: AssetKind; label: string; hint: string; ratio: string; talk?: string; onDone: (m: string) => void }) {
  const a = s.assets.find((x) => x.kind === kind)!;
  const input = artInput(s, kind, talk);
  const gen = useArt(a.mode === "auto" ? input : null, 0.45);
  const src = a.mode === "upload" ? a.url : gen;
  const file = a.fileName ?? artFileName(s, kind);
  const up = a.mode === "upload" ? a.url : undefined;
  return (
    <figure className="kit-art">
      <span className="kit-art__img" style={{ aspectRatio: ratio }}>{src ? <img src={src} alt={`Arte ${label.toLowerCase()} de ${s.name} no SmartSummit 2027`} /> : <span className="kit-art__load" aria-busy="true" />}</span>
      <figcaption><b>{label}</b><span>{hint}</span></figcaption>
      <div className="kit-art__acts">
        <button type="button" className="sbtn sbtn--purple sbtn--sm" onClick={() => downloadArt(input, file, up)}><SIcon name="download-simple" />Baixar</button>
        <button type="button" className="sbtn sbtn--ghost sbtn--sm" onClick={async () => {
          const ok = await shareArt(input, file, "Vou palestrar no SmartSummit 2027!", up);
          if (!ok) { await downloadArt(input, file, up); onDone("Arte baixada. No computador, poste pelo app ou site da rede social."); }
        }}><SIcon name="share-network" />Postar</button>
      </div>
    </figure>
  );
}

export function SpeakerKit({ speaker: s, agenda, symplaUrl }: { speaker: Speaker; agenda: Agenda; symplaUrl: string }) {
  const [msg, setMsg] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => { setUrl(window.location.href); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 3500); return () => clearTimeout(t); }, [msg]);
  const arts = KINDS.filter((k) => s.assets.find((a) => a.kind === k.kind)?.status === "aprovada");
  // só divulga o cupom dos amigos depois de cadastrado na Sympla (senão o código não funciona no checkout)
  const friends = s.coupons.friends?.status === "ativo" ? s.coupons.friends : undefined;
  const first = s.name.split(" ")[0];
  const talk = agenda[0]?.title;
  const text = `Vou palestrar no SmartSummit 2027, dias 4 e 5 de março no ExpoRio, no Rio!${talk ? ` Minha palestra: “${talk}”.` : ""}${friends ? ` Use o meu cupom ${friends.code} e ganhe ${friends.discount}% de desconto no ingresso.` : ""}`;
  const enc = encodeURIComponent;
  const share = [
    { name: "WhatsApp", icon: "whatsapp-logo", href: `https://wa.me/?text=${enc(`${text} ${url}`)}` },
    { name: "LinkedIn", icon: "linkedin-logo", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: "Facebook", icon: "facebook-logo", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: "X", icon: "x-logo", href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}` },
  ] as const;
  const copy = (t: string, m: string) => { navigator.clipboard?.writeText(t).then(() => setMsg(m), () => setMsg("Não deu para copiar. Selecione e copie manualmente.")); };

  return (
    <>
      <header className="phead kit-hero">
        <div className="wrap">
          <div className="kit-hero__in">
            <span className="kit-hero__ph">{s.photoUrl ? <img src={s.photoUrl} alt="" /> : <Portrait seed={s.photoSeed} />}</span>
            <div className="kit-hero__tx">
              <span className="kit-tag">{s.category}</span>
              <h1 className="h-xl">{s.name}</h1>
              <p className="lead">{s.role} · {s.company}</p>
              <p className="kit-hero__ev"><SIcon name="calendar-blank" />4 e 5 de março de 2027 · ExpoRio · Rio de Janeiro</p>
            </div>
          </div>
        </div>
      </header>

      <section className="band">
        <div className="wrap kit">
          <div className="kit__main">
            <div className="sec-head"><div>
              <span className="eyebrow"><SIcon name="sparkle" />Kit de divulgação</span>
              <h2 className="h-lg">{first}, suas artes estão prontas</h2>
              <p className="lead">Baixe e poste nas suas redes. No celular, “Postar” abre direto o Instagram, o WhatsApp e os outros apps.</p>
            </div></div>
            {arts.length === 0
              ? <div className="kit-empty"><SIcon name="clock" className="ic--lg" /><div><b>As suas artes estão em revisão</b><span className="muted">Assim que o marketing aprovar, elas aparecem aqui. Guarde este link.</span></div></div>
              : <div className={`kit-arts kit-arts--${arts.length}`}>{arts.map((k) => <Art key={k.kind} s={s} {...k} talk={talk} onDone={setMsg} />)}</div>}

            <div className="kit-share">
              <h3 className="h-md">Compartilhe este convite</h3>
              <div className="kit-share__row">
                {share.map((n) => <a key={n.name} className="kit-soc" href={n.href} target="_blank" rel="noreferrer" aria-label={`Compartilhar no ${n.name}`}><SIcon name={n.icon} /><span>{n.name}</span></a>)}
                <button type="button" className="kit-soc" onClick={() => copy(url, "Link copiado.")}><SIcon name="link" /><span>Copiar link</span></button>
              </div>
            </div>

            {agenda.length > 0 && (
              <div className="kit-agenda">
                <h3 className="h-md">{agenda.length === 1 ? "Sua palestra" : "Suas palestras"}</h3>
                <ul>{agenda.map((a) => <li key={a.title}><b>{a.title}</b><span className="muted">{a.format} · {fmtDate(a.date, a.start)}{a.stage ? ` · ${a.stage}` : ""}</span></li>)}</ul>
              </div>
            )}
          </div>

          <aside className="kit__side">
            {friends ? (
              <div className="kit-coupon">
                <span className="eyebrow"><SIcon name="tag" />Cupom para os amigos</span>
                <p>Quem comprar com o seu cupom ganha <b>{friends.discount}% de desconto</b> no ingresso.</p>
                <button type="button" className="kit-coupon__code" onClick={() => copy(friends.code, `Cupom ${friends.code} copiado.`)} aria-label={`Copiar cupom ${friends.code}`}>
                  <span>{friends.code}</span><SIcon name="copy" />
                </button>
                <button type="button" className="sbtn sbtn--teal" onClick={() => copy(`${text} Ingressos: ${symplaUrl}`, "Mensagem com o cupom copiada. É só colar.")}><SIcon name="copy" />Copiar mensagem pronta</button>
                <a className="sbtn sbtn--ghost" href={`https://wa.me/?text=${enc(`${text} Ingressos: ${symplaUrl}`)}`} target="_blank" rel="noreferrer"><SIcon name="whatsapp-logo" />Mandar no WhatsApp</a>
                <span className="kit-coupon__note">Vale na compra pela Sympla: o desconto aparece ao digitar o código no checkout.</span>
              </div>
            ) : (
              <div className="kit-coupon"><span className="eyebrow"><SIcon name="tag" />Cupom para os amigos</span><p>O seu cupom de desconto está sendo criado. Ele aparece aqui em breve.</p></div>
            )}
          </aside>
        </div>
      </section>
      <div className={`kit-toast ${msg ? "is-on" : ""}`} role="status" aria-live="polite">{msg}</div>
    </>
  );
}
