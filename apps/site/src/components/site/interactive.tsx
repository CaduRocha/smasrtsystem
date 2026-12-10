"use client";
import Link from "next/link";
import type { TicketCategory } from "@/lib/data/types";
import { brl } from "@/lib/format";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Session, Speaker, Stage, Talk, Track } from "@/lib/data/types";
import { Portrait } from "@/components/art";
import { SIcon } from "./ui";
import { db, CURRENT_EVENT_ID, IS_MOCK } from "@/lib/data";
import { dateShort, weekday } from "@/lib/format";

import { trackColor } from "./colors";

// ---------- Contagem regressiva ----------
export function Countdown({ target }: { target: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(0, new Date(target).getTime() - (now ?? 0));
  const parts = now === null ? ["—", "—", "—", "—"] : [Math.floor(diff / 864e5), Math.floor(diff / 36e5) % 24, Math.floor(diff / 6e4) % 60, Math.floor(diff / 1e3) % 60].map((n) => String(n).padStart(2, "0"));
  const labels = ["dias", "horas", "min", "seg"];
  return (
    <div className="count" role="timer" aria-label={now === null ? "Contagem regressiva" : `Faltam ${parts[0]} dias para o evento`}>
      {parts.map((p, i) => <div className="count__i" key={labels[i]}><span className="count__n">{p}</span><span className="count__l">{labels[i]}</span></div>)}
    </div>
  );
}

// ---------- Cartão e modal de palestrante ----------
export function SpeakerCard({ s, track, onOpen }: { s: Speaker; track?: Track; onOpen: () => void }) {
  return (
    <button type="button" className="spk" onClick={onOpen} aria-label={`${s.name}, ${s.role} na ${s.company}. Ver detalhes`}>
      <div className="spk__ph">{s.photoUrl ? <img src={s.photoUrl} alt={`Foto de ${s.name}`} /> : <Portrait seed={s.photoSeed} title={`Retrato ilustrativo de ${s.name}`} />}{track && <span className="spk__tr">{track.name}</span>}</div>
      <div className="spk__tx"><span className="spk__n">{s.name}</span><span className="spk__r">{s.role} · {s.company}</span></div>
    </button>
  );
}

function SpeakerModal({ s, talks, sessions, stages, onClose }: { s: Speaker; talks: Talk[]; sessions: Session[]; stages: Stage[]; onClose: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [onClose]);
  const mine = talks.filter((t) => t.speakers.some((x) => x.speakerId === s.id));
  return (
    <div className="smodal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="smodal__box" role="dialog" aria-modal="true" aria-labelledby="spk-t">
        <button ref={ref} type="button" className="smodal__x" aria-label="Fechar" onClick={onClose}><SIcon name="x" /></button>
        <div className="smodal__ph">{s.photoUrl ? <img src={s.photoUrl} alt={`Foto de ${s.name}`} /> : <Portrait seed={s.photoSeed} title={`Retrato ilustrativo de ${s.name}`} />}</div>
        <div className="smodal__tx">
          <div><h2 id="spk-t" className="h-md" style={{ fontWeight: 500 }}>{s.name}</h2><p className="muted">{s.role} · {s.company}</p></div>
          <p>{s.bio}</p>
          {mine.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <h3 style={{ fontSize: 15, fontWeight: 500 }}>No SmartSummit 2027</h3>
              {mine.map((t) => {
                const ss = sessions.find((x) => x.talkId === t.id);
                const role = t.speakers.find((x) => x.speakerId === s.id)?.role;
                return (
                  <div key={t.id} className="scard" style={{ borderTopWidth: 1 }}>
                    <div className="scard__meta">
                      {ss ? <><span><SIcon name="calendar-blank" />{weekday(ss.date)}, {dateShort(ss.date)}</span><span><SIcon name="clock" />{ss.start}–{ss.end}</span><span><SIcon name="map-pin" />{stages.find((x) => x.id === ss.stageId)?.name}</span></> : <span>Horário em breve</span>}
                    </div>
                    <h3>{t.title}</h3>
                    <span className="pill">{t.format}{role === "moderador" ? " · moderação" : ""}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type SpeakerProps = { speakers: Speaker[]; talks: Talk[]; sessions: Session[]; stages: Stage[]; tracks: Track[] };
const trackOfSpeaker = (s: Speaker, talks: Talk[], tracks: Track[]) => tracks.find((t) => t.id === talks.find((k) => k.speakers.some((x) => x.speakerId === s.id))?.trackId);

/** Carrossel da home (setas + rolagem nativa com snap). */
/** Home: palestrantes em linhas; cada linha é um carrossel independente. */
export function SpeakerRail(p: SpeakerProps & { rows?: number }) {
  const n = p.rows ?? 3;
  const [open, setOpen] = useState<Speaker | null>(null);
  const per = Math.ceil(p.speakers.length / n);
  const lines = Array.from({ length: n }, (_, r) => p.speakers.slice(r * per, (r + 1) * per)).filter((l) => l.length);
  const LABELS = ["Destaques", "Também no palco", "E mais"];
  return (
    <>
      <div className="rails">
        {lines.map((list, r) => (
          <div key={r}>
            <h3 className="rail-row__label">{LABELS[r] ?? `Linha ${r + 1}`} <span>{list.length}</span></h3>
            <RailRow index={r + 1} total={lines.length} list={list} p={p} onOpen={setOpen} />
          </div>
        ))}
      </div>
      {open && <SpeakerModal s={open} {...p} onClose={() => setOpen(null)} />}
    </>
  );
}

function RailRow({ index, total, list, p, onOpen }: { index: number; total: number; list: Speaker[]; p: SpeakerProps; onOpen: (s: Speaker) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const sync = () => { const el = ref.current; if (el) setEdge({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 }); };
  useEffect(() => { sync(); window.addEventListener("resize", sync); return () => window.removeEventListener("resize", sync); }, []);
  const go = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="rail-row">
      <button type="button" className="rail-row__btn rail-row__btn--prev" hidden={edge.start} aria-label={`Linha ${index}: palestrantes anteriores`} onClick={() => go(-1)}><SIcon name="arrow-left" /></button>
      <div className="rail rail--row" ref={ref} tabIndex={0} onScroll={sync} aria-label={`Palestrantes, linha ${index} de ${total}`} onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}>
        {list.map((s) => <SpeakerCard key={s.id} s={s} track={trackOfSpeaker(s, p.talks, p.tracks)} onOpen={() => onOpen(s)} />)}
      </div>
      <button type="button" className="rail-row__btn rail-row__btn--next" hidden={edge.end} aria-label={`Linha ${index}: próximos palestrantes`} onClick={() => go(1)}><SIcon name="arrow-right" /></button>
    </div>
  );
}

/** Página Palestrantes: busca + filtro por trilha + modal. */
export function SpeakersExplorer(p: SpeakerProps) {
  const [q, setQ] = useState("");
  const [tr, setTr] = useState("");
  const [open, setOpen] = useState<Speaker | null>(null);
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const list = p.speakers.filter((s) => (!q || norm(`${s.name} ${s.company} ${s.role}`).includes(norm(q))) && (!tr || p.talks.some((t) => t.trackId === tr && t.speakers.some((x) => x.speakerId === s.id))));
  const used = p.tracks.filter((t) => p.talks.some((k) => k.trackId === t.id && k.speakers.length));
  return (
    <>
      <div className="filters">
        <label className="sinput"><SIcon name="magnifying-glass" /><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Buscar palestrante</span><input placeholder="Buscar por nome ou empresa" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="chipf" aria-pressed={!tr} onClick={() => setTr("")}>Todas as trilhas</button>
        {used.map((t) => <button key={t.id} type="button" className="chipf" aria-pressed={tr === t.id} onClick={() => setTr(tr === t.id ? "" : t.id)}>{t.name}</button>)}
      </div>
      <p className="muted" style={{ marginBottom: 20, fontSize: 14 }} aria-live="polite">{list.length} {list.length === 1 ? "palestrante" : "palestrantes"}</p>
      {list.length ? (
        <div className="spk-grid">{list.map((s) => <SpeakerCard key={s.id} s={s} track={trackOfSpeaker(s, p.talks, p.tracks)} onOpen={() => setOpen(s)} />)}</div>
      ) : (
        <div className="empty-s">Nenhum palestrante para essa busca. <button type="button" className="slink" style={{ border: 0, background: "none" }} onClick={() => { setQ(""); setTr(""); }}>Limpar filtros</button></div>
      )}
      {open && <SpeakerModal s={open} {...p} onClose={() => setOpen(null)} />}
    </>
  );
}

// ---------- Programação ----------
export function ScheduleExplorer({ days, sessions, talks, speakers, stages, tracks, limit }: SpeakerProps & { days: string[]; limit?: number }) {
  const [day, setDay] = useState(days[0]);
  const [stage, setStage] = useState("");
  const [track, setTrack] = useState("");
  const list = useMemo(() => sessions.filter((s) => s.date === day && (!stage || s.stageId === stage) && (!track || talks.find((t) => t.id === s.talkId)?.trackId === track)), [sessions, day, stage, track, talks]);
  const slots = Array.from(new Set(list.map((s) => s.start))).sort();
  const shown = limit ? slots.slice(0, limit) : slots;
  return (
    <>
      <div className="filters" style={{ justifyContent: "space-between" }}>
        <div className="daytabs" role="tablist" aria-label="Dia">
          {days.map((d, i) => <button key={d} type="button" role="tab" aria-selected={d === day} onClick={() => setDay(d)}>Dia {i + 1} · {weekday(d).slice(0, 3)}, {dateShort(d)}</button>)}
        </div>
        {!limit && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label className="sfield" style={{ minWidth: 180 }}><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Palco</span>
              <select value={stage} onChange={(e) => setStage(e.target.value)}><option value="">Todos os palcos</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label className="sfield" style={{ minWidth: 200 }}><span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Trilha</span>
              <select value={track} onChange={(e) => setTrack(e.target.value)}><option value="">Todas as trilhas</option>{tracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          </div>
        )}
      </div>
      <div className="agenda-list" role="tabpanel">
        {shown.map((start) => {
          const here = list.filter((s) => s.start === start);
          return (
            <div className="slot-row" key={start}>
              <div className="slot-row__t">{start}<small>até {here.map((h) => h.end).sort().pop()}</small></div>
              <div className="slot-row__sessions">
                {here.map((s) => {
                  const t = talks.find((x) => x.id === s.talkId)!;
                  const tr = tracks.find((x) => x.id === t.trackId);
                  return (
                    <article key={s.id} className="scard" style={{ ["--track" as string]: trackColor(tr) }}>
                      <div className="scard__meta"><span><SIcon name="map-pin" />{stages.find((x) => x.id === s.stageId)?.name}</span><span className="pill">{t.format}</span>{tr && <span className="pill" style={{ background: "transparent", boxShadow: `inset 0 0 0 1px ${trackColor(tr)}` }}>{tr.name}</span>}</div>
                      <h3>{t.title}</h3>
                      <div className="scard__sp">
                        {t.speakers.map((x) => {
                          const sp = speakers.find((k) => k.id === x.speakerId);
                          if (!sp) return null;
                          return <div className="scard__p" key={x.speakerId}><span className="av"><Portrait seed={sp.photoSeed} /></span><span>{sp.name}{x.role === "moderador" && " (moderação)"}<small>{sp.role} · {sp.company}</small></span></div>;
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })}
        {shown.length === 0 && <div className="empty-s">Nenhuma sessão para esse filtro.</div>}
      </div>
    </>
  );
}

// ---------- Formulário: seja patrocinador ----------
export function SponsorLeadForm({ cotas }: { cotas: string[] }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  const [f, setF] = useState({ nome: "", empresa: "", email: "", telefone: "", cota: "", msg: "" });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (!f.nome.trim()) x.nome = "Diga seu nome.";
    if (!f.empresa.trim()) x.empresa = "Diga o nome da empresa.";
    if (!/^\S+@\S+\.\S+$/.test(f.email)) x.email = "Use um e-mail válido, como nome@empresa.com.";
    setErr(x);
    if (Object.keys(x).length) return;
    setBusy(true);
    try {
      // vira notificação para a equipe no backoffice (o CRM fica para uma fase futura)
      await db.submitLead({ eventId: CURRENT_EVENT_ID, kind: "patrocinio", name: f.nome.trim(), company: f.empresa.trim(), email: f.email.trim(), phone: f.telefone, interest: f.cota, message: f.msg });
      setSent(true);
    } catch {
      setErr({ form: "Não deu para enviar agora. Tente de novo em instantes ou escreva para o comercial." });
    }
    setBusy(false);
  };
  if (sent) return (
    <div className="okbox" role="status"><SIcon name="check-circle" className="ic--lg" /><div><b style={{ fontWeight: 500 }}>Recebemos seu interesse, {f.nome.split(" ")[0]}.</b><p>O time comercial responde em até 2 dias úteis.</p></div></div>
  );
  const field = (k: keyof typeof f, label: string, type = "text", full = false) => (
    <label className={`sfield ${full ? "full" : ""}`}>{label}
      <input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} aria-invalid={!!err[k] || undefined} />
      {err[k] && <span className="err">{err[k]}</span>}
    </label>
  );
  return (
    <form className="sform" onSubmit={submit} noValidate>
      {field("nome", "Seu nome")}{field("empresa", "Empresa")}{field("email", "E-mail", "email")}{field("telefone", "Telefone ou WhatsApp (opcional)", "tel")}
      <label className="sfield full">Cota de interesse (opcional)
        <select value={f.cota} onChange={(e) => setF({ ...f, cota: e.target.value })}><option value="">Ainda não sei</option>{cotas.map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <label className="sfield full">Conte o que sua marca busca (opcional)<textarea value={f.msg} onChange={(e) => setF({ ...f, msg: e.target.value })} /></label>
      {err.form && <p className="full err" role="alert">{err.form}</p>}
      <div className="full"><button type="submit" className="sbtn sbtn--purple" disabled={busy}>{busy ? "Enviando…" : "Quero falar com o comercial"}<SIcon name="arrow-right" /></button></div>
    </form>
  );
}

// ---------- Ingressos por grupo de preço ----------

const OFFERS = [
  { id: "pf", label: "Pessoa Física", off: 0, note: "Preço cheio do lote atual, compra direta na Sympla." },
  { id: "empresas", label: "Ofertas Empresas", off: 15, note: "15% de desconto na compra com CNPJ, a partir de 5 ingressos." },
  { id: "grupos", label: "Ofertas para Grupos", off: 25, note: "25% de desconto para grupos a partir de 10 pessoas." },
] as const;

/** Cards de ingresso com abas por grupo de preço. Descontos FICTÍCIOS (protótipo). */
export function TicketOffers({ tickets, url }: { tickets: TicketCategory[]; url: string }) {
  const [tab, setTab] = useState<(typeof OFFERS)[number]["id"]>("pf");
  const offer = OFFERS.find((o) => o.id === tab)!;
  return (
    <>
      <div className="filters" style={{ justifyContent: "center", flexDirection: "column", gap: 12 }}>
        <div className="daytabs" role="tablist" aria-label="Categoria de preço">
          {OFFERS.map((o) => (
            <button key={o.id} type="button" role="tab" aria-selected={tab === o.id} onClick={() => setTab(o.id)}>
              {o.label}{o.off > 0 && ` · −${o.off}%`}
            </button>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 14, textAlign: "center" }}>{offer.note}{IS_MOCK ? " Valores e descontos fictícios para o protótipo." : ""}</p>
      </div>
      <div className="tickets" role="tabpanel">
        {tickets.map((t) => {
          const price = t.price * (1 - offer.off / 100);
          return (
            <article key={t.id} className={`ticket ${t.kind === "VIP" ? "ticket--vip" : ""}`}>
              {offer.off > 0 ? <span className="ticket__badge">−{offer.off}%</span>
                : (t.kind === "Feira" && t.days === 2) ? <span className="ticket__badge">Mais vendido</span>
                : (t.kind === "VIP" && t.days === 2) ? <span className="ticket__badge">Experiência completa</span> : null}
              <span className="ticket__kind">{t.kind === "VIP" ? "VIP" : "Feira Normal"} · {t.days} {t.days === 1 ? "dia" : "dias"}</span>
              <h3 className="ticket__name">{t.kind === "VIP" ? "Acesso VIP" : "Acesso à feira e palcos"}</h3>
              <div>
                {offer.off > 0 && <s className="ticket__was">{brl(t.price)}</s>}
                <div className="ticket__price">{brl(price)}<small>/pessoa</small></div>
              </div>
              <ul>{t.perks.map((p) => <li key={p}><SIcon name="check" />{p}</li>)}</ul>
              {offer.off > 0
                ? <Link className={`sbtn ${t.kind === "VIP" ? "sbtn--teal" : "sbtn--purple"}`} href="/patrocinadores#seja">Solicitar proposta<SIcon name="arrow-right" /></Link>
                : <a className={`sbtn ${t.kind === "VIP" ? "sbtn--teal" : "sbtn--purple"}`} href={url} target="_blank" rel="noreferrer">Comprar na Sympla<SIcon name="arrow-up-right" /></a>}
            </article>
          );
        })}
      </div>
    </>
  );
}
