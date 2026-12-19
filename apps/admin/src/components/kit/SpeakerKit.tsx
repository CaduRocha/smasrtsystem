"use client";
import { useEffect, useState } from "react";
import type { AssetKind, Speaker } from "@/lib/data/types";
import { artFile, artFileName, artInput, downloadArt, shareArt, useArt } from "@/lib/art/speaker-art";
import { Portrait } from "@/components/art";
import { SIcon } from "./chrome";

type Agenda = { title: string; format: string; date?: string; start?: string; stage?: string }[];
const KINDS: { kind: AssetKind; label: string; hint: string; ratio: string }[] = [
  { kind: "feed", label: "Feed", hint: "Instagram e LinkedIn · 1080 × 1350", ratio: "4 / 5" },
  { kind: "stories", label: "Stories", hint: "Instagram e WhatsApp · 1080 × 1920", ratio: "9 / 16" },
  { kind: "site", label: "Quadrada", hint: "Posts e perfis · 1080 × 1080", ratio: "1 / 1" },
];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const fmtDate = (iso?: string, hhmm?: string) => (iso ? `${Number(iso.slice(8, 10))} de ${MONTHS[Number(iso.slice(5, 7)) - 1]}${hhmm ? ` · ${hhmm}` : ""}` : "Data e horário em breve");
const canShareFiles = (f: File) => {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  return !!nav.share && !!nav.canShare?.({ files: [f] });
};

function Art({ s, kind, label, hint, ratio, talk, caption, onDone }: { s: Speaker; kind: AssetKind; label: string; hint: string; ratio: string; talk?: string; caption: string; onDone: (m: string) => void }) {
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
          const ok = await shareArt(input, file, caption, up);
          if (!ok) { await downloadArt(input, file, up); onDone("Arte baixada. No computador, poste pelo app ou site da rede social."); }
        }}><SIcon name="share-network" />Postar</button>
      </div>
    </figure>
  );
}

/** Imagem em destaque para postar: a arte do feed (com a foto do palestrante) ou, sem arte, a própria foto. */
function PostImage({ s, talk }: { s: Speaker; talk?: string }) {
  const a = s.assets.find((x) => x.kind === "feed" && x.status === "aprovada");
  const gen = useArt(a && a.mode === "auto" ? artInput(s, "feed", talk) : null, 0.6);
  const src = a ? (a.mode === "upload" ? a.url : gen) : s.photoUrl;
  return (
    <span className="kit-post__img" style={{ aspectRatio: a ? "4 / 5" : "1 / 1" }}>
      {src ? <img src={src} alt={`Imagem para compartilhar: ${s.name} no SmartSummit 2027`} /> : a ? <span className="kit-art__load" aria-busy="true" /> : <Portrait seed={s.photoSeed} />}
    </span>
  );
}

export function SpeakerKit({ speaker: s, agenda, symplaUrl }: { speaker: Speaker; agenda: Agenda; symplaUrl: string }) {
  const [msg, setMsg] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => { setUrl(window.location.href); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 4500); return () => clearTimeout(t); }, [msg]);
  const arts = KINDS.filter((k) => s.assets.find((a) => a.kind === k.kind)?.status === "aprovada");
  // só divulga o cupom dos amigos depois de cadastrado na Sympla (senão o código não funciona no checkout)
  const friends = s.coupons.friends?.status === "ativo" ? s.coupons.friends : undefined;
  const first = s.name.split(" ")[0];
  const talk = agenda[0]?.title;

  // Sugestão de legenda (o palestrante pode editar antes de copiar)
  const suggestion = [
    "Vou palestrar no SmartSummit 2027!",
    talk ? `Minha palestra: “${talk}”.` : "",
    "Dias 4 e 5 de março, no ExpoRio, Rio de Janeiro.",
    friends ? `Use meu cupom "${friends.code}" e garanta ${friends.discount}% de desconto no seu ingresso.` : "Garanta o seu ingresso e venha me ver.",
    `Ingressos: ${symplaUrl}`,
    "#SmartSummit2027",
  ].filter(Boolean).join("\n\n");
  const [caption, setCaption] = useState(suggestion);
  const oneLine = caption.replace(/\n+/g, " ");

  // Arte para o Instagram pronta antes do clique: o iPhone só abre o menu de compartilhar se o arquivo já existir
  const igKind = (["feed", "site", "stories"] as const).find((k) => s.assets.find((a) => a.kind === k)?.status === "aprovada");
  const [igFile, setIgFile] = useState<File | null>(null);
  useEffect(() => {
    if (!igKind) return;
    const a = s.assets.find((x) => x.kind === igKind)!;
    let alive = true;
    artFile(artInput(s, igKind, talk), a.fileName ?? artFileName(s, igKind), a.mode === "upload" ? a.url : undefined).then((f) => alive && setIgFile(f), () => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [igKind, s.id, talk]);

  const copy = (t: string, m: string) => { navigator.clipboard?.writeText(t).then(() => setMsg(m), () => setMsg("Não deu para copiar. Selecione e copie manualmente.")); };
  const toInstagram = async () => {
    navigator.clipboard?.writeText(caption).catch(() => {});
    if (igFile && canShareFiles(igFile)) {
      try {
        await navigator.share({ files: [igFile] });
        setMsg("Legenda copiada: no Instagram, cole na descrição do post.");
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") setMsg("Não deu para abrir o Instagram. Baixe a arte e poste pelo app.");
      }
      return;
    }
    // computador ou navegador sem compartilhamento de arquivos: baixa a arte e abre o Instagram
    window.open("https://www.instagram.com/", "_blank", "noopener");
    if (igFile) {
      const href = URL.createObjectURL(igFile);
      const el = document.createElement("a");
      el.href = href; el.download = igFile.name;
      document.body.appendChild(el); el.click(); el.remove();
      setTimeout(() => URL.revokeObjectURL(href), 10000);
      setMsg("Arte baixada e legenda copiada. Crie o post no Instagram e cole a legenda.");
    } else {
      setMsg("Legenda copiada. Crie o post no Instagram e cole a legenda.");
    }
  };

  const enc = encodeURIComponent;
  // WhatsApp monta a prévia com o PRIMEIRO link da mensagem: o link desta página vem antes do da Sympla,
  // para a prévia mostrar a arte do palestrante (opengraph-image), e não a imagem da Sympla.
  const waText = url ? `${url}\n\n${caption}` : caption;
  const share = [
    { name: "WhatsApp", icon: "whatsapp-logo", href: `https://wa.me/?text=${enc(waText)}` },
    { name: "LinkedIn", icon: "linkedin-logo", href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: "Facebook", icon: "facebook-logo", href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: "X", icon: "x-logo", href: `https://twitter.com/intent/tweet?text=${enc(oneLine.slice(0, 220))}&url=${enc(url)}` },
  ] as const;

  return (
    <>
      <header className="phead kit-hero">
        {/* cubos da identidade, desfocados ao fundo (decorativos) */}
        <span className="kit-cube kit-cube--lg" aria-hidden />
        <span className="kit-cube kit-cube--sm kit-cube--a" aria-hidden />
        <span className="kit-cube kit-cube--md" aria-hidden />
        <span className="kit-cube kit-cube--sm kit-cube--b" aria-hidden />
        <div className="wrap">
          <div className="kit-hero__in">
            <span className="kit-hero__ph">{s.photoUrl ? <img src={s.photoUrl} alt={`Foto de ${s.name}`} /> : <Portrait seed={s.photoSeed} />}</span>
            <div className="kit-hero__tx">
              <span className="kit-hero__tag">Palestrante</span>
              <h1 className="kit-hero__name">{s.name}</h1>
              <p className="kit-hero__role">{s.role}{s.company && <><br />{s.company}</>}</p>
              <p className="kit-hero__ev"><SIcon name="calendar-blank" />4 e 5 de março de 2027 · ExpoRio · Rio de Janeiro</p>
            </div>
          </div>
        </div>
      </header>

      <section className="band">
        <div className="wrap kit">
          <div className="kit__main">
            <div className="kit-post" id="compartilhe">
              <div className="sec-head"><div>
                <span className="eyebrow"><SIcon name="sparkle" />Kit de divulgação</span>
                <h2 className="h-lg">{first}, conte para todo mundo</h2>
                <p className="lead">Poste a sua arte com a legenda pronta. No celular, o botão do Instagram abre o app com a imagem; a legenda já fica copiada, é só colar.</p>
              </div></div>
              <div className="kit-post__grid">
                <PostImage s={s} talk={talk} />
                <div className="kit-post__tx">
                  <label className="kit-caption">
                    <span className="kit-caption__lbl"><SIcon name="chat-text" />Sugestão de texto para a legenda</span>
                    <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={9} />
                    <span className="kit-caption__help">Edite à vontade antes de copiar.{friends ? " O seu cupom já está no texto." : ""}</span>
                  </label>
                  <div className="kit-post__acts">
                    <button type="button" className="sbtn sbtn--purple kit-ig" onClick={toInstagram}><SIcon name="instagram-logo" />Postar no Instagram</button>
                    <button type="button" className="sbtn sbtn--ghost" onClick={() => copy(caption, "Legenda copiada. É só colar.")}><SIcon name="copy" />Copiar legenda</button>
                    {caption !== suggestion && <button type="button" className="kit-caption__reset" onClick={() => setCaption(suggestion)}>Voltar ao texto sugerido</button>}
                  </div>
                </div>
              </div>
            </div>

            <div className="kit-share">
              <h3 className="h-md">Compartilhe nas outras redes</h3>
              <div className="kit-share__row">
                <button type="button" className="kit-soc" onClick={toInstagram}><SIcon name="instagram-logo" /><span>Instagram</span></button>
                {share.map((n) => <a key={n.name} className="kit-soc" href={n.href} target="_blank" rel="noreferrer" aria-label={`Compartilhar no ${n.name}`}><SIcon name={n.icon} /><span>{n.name}</span></a>)}
                <button type="button" className="kit-soc" onClick={() => copy(url, "Link copiado.")}><SIcon name="link" /><span>Copiar link</span></button>
              </div>
            </div>

            <div className="kit-share">
              <h3 className="h-md">Todas as suas artes</h3>
              {arts.length === 0
                ? <div className="kit-empty"><SIcon name="clock" className="ic--lg" /><div><b>As suas artes estão sendo preparadas</b><span className="muted">Elas aparecem aqui assim que a sua foto estiver no cadastro. Guarde este link.</span></div></div>
                : <div className={`kit-arts kit-arts--${arts.length}`}>{arts.map((k) => <Art key={k.kind} s={s} {...k} talk={talk} caption={caption} onDone={setMsg} />)}</div>}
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
                <button type="button" className="sbtn sbtn--teal" onClick={() => copy(caption, "Mensagem com o cupom copiada. É só colar.")}><SIcon name="copy" />Copiar mensagem pronta</button>
                <a className="sbtn sbtn--ghost" href={`https://wa.me/?text=${enc(waText)}`} target="_blank" rel="noreferrer"><SIcon name="whatsapp-logo" />Mandar no WhatsApp</a>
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
