"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { db } from "@/lib/data";
import type { Session, Talk } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { useFormats } from "@/lib/formats";
import { EVENT_ID, useAdmin } from "@/components/admin/AdminContext";
import { DataTable } from "@/components/ds/DataTable";
import { Alert, Button, PageHeader, Segmented, Toggle, cx } from "@/components/ds/primitives";
import { FormatTag } from "@/components/admin/status";
import { ConfirmDialog, Drawer, useToast } from "@/components/ds/overlays";
import { Select, TextArea, TextField } from "@/components/ds/fields";
import { StatusTag, statusLabel } from "@/components/admin/status";
import { seriesColor } from "@/components/ds/charts";
import { Icon } from "@/components/ds/Icon";
import { dateShort, fromMin, toMin, weekday } from "@/lib/format";
import { conflictText, findConflicts, stageClash, withinEvent } from "@/lib/schedule";

const START = 8 * 60, END = 19 * 60, STEP = 15, ROW = 28;
const y = (hhmm: string) => ((toMin(hhmm) - START) / STEP) * ROW;

export default function SchedulePage() {
  const { event } = useAdmin();
  const toast = useToast();
  const ss = useCollection(db.sessions, { eventId: EVENT_ID });
  const talks = useCollection(db.talks, { eventId: EVENT_ID });
  const tracks = useCollection(db.tracks, { eventId: EVENT_ID });
  const stages = useCollection(db.stages, { eventId: EVENT_ID });
  const speakers = useCollection(db.speakers, { eventId: EVENT_ID });
  const days = event ? [event.startDate, event.endDate] : ["2027-03-04", "2027-03-05"];
  const [day, setDay] = useState(days[0]);
  const [view, setView] = useState<"grade" | "lista">("grade");
  const [stageF, setStageF] = useState("");
  // no celular a lista é mais legível que a grade (e arrastar não funciona bem no toque)
  useEffect(() => { if (window.matchMedia("(max-width: 767px)").matches) setView("lista"); }, []);
  const [published, setPublished] = useState(true);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<{ stage: string; min: number } | null>(null);
  const [edit, setEdit] = useState<(Omit<Session, "id"> & { id?: string }) | null>(null);
  const [err, setErr] = useState("");
  const [del, setDel] = useState<Session | null>(null);
  const formats = useFormats();
  /** Dados da palestra editados junto com a sessão (mesmo cadastro da tela Palestras). */
  type TalkDraft = Pick<Talk, "title" | "trackId" | "format" | "status" | "published">;
  const [td, setTd] = useState<TalkDraft | null>(null);
  const [newTalk, setNewTalk] = useState<string | null>(null);
  const draftOf = (id: string): TalkDraft | null => { const t = talks.items.find((x) => x.id === id); return t ? { title: t.title, trackId: t.trackId, format: t.format, status: t.status, published: t.published } : null; };
  const openSession = (s: Omit<Session, "id"> & { id?: string }) => { setErr(""); setNewTalk(null); setEdit({ ...s }); setTd(s.talkId ? draftOf(s.talkId) : null); };
  const colRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const cols = stages.items.filter((s) => s.status === "ativo" && (!stageF || s.id === stageF));
  const conflicts = useMemo(() => findConflicts(ss.items, talks.items), [ss.items, talks.items]);
  const conflictIds = new Set(conflicts.flatMap((c) => [c.a.id, c.b.id]));
  const talk = (id: string) => talks.items.find((t) => t.id === id);
  const names = (talkId: string) => talk(talkId)?.speakers.map((x) => speakers.items.find((s) => s.id === x.speakerId)?.name).filter(Boolean).join(", ") || "Sem palestrante";
  const color = (talkId: string) => seriesColor((tracks.items.find((t) => t.id === talk(talkId)?.trackId)?.color ?? 1) - 1);
  const daySessions = ss.items.filter((s) => s.date === day);
  const scheduledTalks = new Set(ss.items.map((s) => s.talkId));

  const minFromEvent = (stageId: string, clientY: number) => {
    const el = colRefs.current[stageId];
    if (!el) return START;
    const r = el.getBoundingClientRect();
    return Math.max(START, Math.min(END - STEP, START + Math.round((clientY - r.top) / ROW) * STEP));
  };
  const drop = async (stageId: string, min: number) => {
    const s = ss.items.find((x) => x.id === drag);
    setDrag(null); setOver(null);
    if (!s) return;
    const dur = toMin(s.end) - toMin(s.start);
    const cand = { ...s, stageId, date: day, start: fromMin(min), end: fromMin(Math.min(END, min + dur)) };
    if (cand.start === s.start && cand.stageId === s.stageId && cand.date === s.date) return;
    const clash = stageClash(cand, ss.items);
    if (clash) return toast(`Não deu para mover: ${stages.items.find((x) => x.id === stageId)?.name} já tem “${talk(clash.talkId)?.title}” às ${clash.start}.`, { icon: "warning-circle" });
    const prev = { stageId: s.stageId, date: s.date, start: s.start, end: s.end };
    await ss.update(s.id, { stageId: cand.stageId, date: cand.date, start: cand.start, end: cand.end });
    if (cand.stageId !== s.stageId) talks.update(s.talkId, { stageId: cand.stageId });
    const after = findConflicts(ss.items.map((x) => (x.id === s.id ? cand : x)), talks.items).filter((c) => c.kind === "palestrante" && (c.a.id === s.id || c.b.id === s.id));
    toast(after.length ? `Movida para ${cand.start}, mas há conflito de palestrante.` : `“${talk(s.talkId)?.title}” movida para ${cand.start}.`,
      { icon: after.length ? "warning" : "check-circle", action: { label: "Desfazer", onClick: () => ss.update(s.id, prev) } });
  };
  const save = async () => {
    if (!edit || !event) return;
    if (!edit.talkId) return setErr("Escolha a palestra.");
    if (!withinEvent(edit, event.startDate, event.endDate)) return setErr("O horário precisa estar entre 08:00 e 20:00, nos dias do evento, e o fim depois do início.");
    const clash = stageClash({ ...edit, id: edit.id ?? "" }, ss.items);
    if (clash) return setErr(`O palco já tem “${talk(clash.talkId)?.title}” das ${clash.start} às ${clash.end}. Escolha outro horário ou palco.`);
    if (td && !td.title.trim()) return setErr("O título da palestra não pode ficar vazio.");
    if (edit.id) await ss.update(edit.id, edit); else { const { id: _i, ...r } = edit; await ss.create(r); }
    // a palestra é a mesma da tela Palestras: título, trilha, formato, status e palco ficam sincronizados
    if (td) await talks.update(edit.talkId, { ...td, stageId: edit.stageId });
    toast(edit.id ? "Sessão e palestra atualizadas." : "Sessão criada na grade.", { icon: "check-circle" });
    setEdit(null);
  };
  const openNew = (stageId?: string, start = "09:00") => openSession({ eventId: EVENT_ID, talkId: "", stageId: stageId ?? cols[0]?.id ?? "", date: day, start, end: fromMin(toMin(start) + 45), status: "a-confirmar", notes: "" });
  const createTalk = async () => {
    if (!edit || !newTalk?.trim()) return;
    const t = await talks.create({ eventId: EVENT_ID, title: newTalk.trim(), description: "", theme: "", trackId: tracks.items[0]?.id ?? "", format: "Palestra", status: "rascunho", published: false, stageId: edit.stageId, speakers: [] });
    setEdit({ ...edit, talkId: t.id }); setTd(draftOf(t.id) ?? { title: t.title, trackId: t.trackId, format: t.format, status: t.status, published: t.published }); setNewTalk(null);
    toast(`Palestra “${t.title}” criada como rascunho. Complete palestrantes e descrição em Palestras.`, { icon: "check-circle" });
  };

  return (
    <>
      <PageHeader crumbs={[{ label: "Conteúdo" }, { label: "Programação" }]} title="Programação"
        description="Arraste as sessões para mudar horário ou palco. O sistema bloqueia sobreposição no mesmo palco e avisa conflito de palestrante."
        actions={<>
          <Toggle checked={published} onChange={(v) => { setPublished(v); toast(v ? "Programação publicada no site." : "Programação oculta no site."); }} label="Publicada no site" />
          <Button variant="primary" icon="plus" onClick={() => openNew()}>Nova sessão</Button>
        </>} />
      {conflicts.length > 0 && (
        <Alert tone="critical" title={`${conflicts.length} ${conflicts.length === 1 ? "conflito precisa" : "conflitos precisam"} de atenção`}>
          {conflicts.map((c, i) => <p key={i}>{dateShort(c.a.date)} · {conflictText(c, talks.items, speakers.items, stages.items)}</p>)}
        </Alert>
      )}
      <div className="row-g" style={{ justifyContent: "space-between" }}>
        <div className="row-g">
          <Segmented label="Dia" fit value={day} onChange={setDay} items={days.map((d, i) => ({ value: d, label: `Dia ${i + 1} · ${weekday(d).slice(0, 3)} ${dateShort(d)}` }))} />
          <Select label="Palco" hideLabel size="sm" value={stageF} placeholder="Todos os palcos" options={[{ value: "", label: "Todos os palcos" }, ...stages.items.filter((s) => s.status === "ativo").map((s) => ({ value: s.id, label: s.name }))]} onChange={setStageF} />
        </div>
        <Segmented label="Visualização" fit value={view} onChange={setView} items={[{ value: "grade", label: "Grade", icon: "columns" }, { value: "lista", label: "Lista", icon: "list" }]} />
      </div>

      {view === "grade" ? (
        <section className="panel" aria-label={`Grade do dia ${dateShort(day)}`} aria-busy={ss.loading || undefined}>
          <div className="sched ds-text-backoffice-body-sm" style={{ ["--cols" as string]: cols.length, ["--row" as string]: `${ROW}px` }}>
            <div className="sched__corner muted">Hora</div>
            {cols.map((c) => (
              <div className="sched__head" key={c.id}>
                <div><span className="ds-text-backoffice-heading-sm ellipsis">{c.name}</span><span className="muted">{c.capacity.toLocaleString("pt-BR")} lugares · {daySessions.filter((s) => s.stageId === c.id).length} sessões</span></div>
              </div>
            ))}
            <div className="sched__times" style={{ height: ((END - START) / STEP) * ROW }}>
              {Array.from({ length: (END - START) / 30 }).map((_, i) => <div className="sched__time" key={i}>{fromMin(START + i * 30)}</div>)}
            </div>
            {cols.map((c) => (
              <div key={c.id} ref={(el) => { colRefs.current[c.id] = el; }} className={cx("sched__col", over?.stage === c.id && "is-over")} style={{ height: ((END - START) / STEP) * ROW }}
                onDragOver={(e) => { e.preventDefault(); setOver({ stage: c.id, min: minFromEvent(c.id, e.clientY - 10) }); }}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => { e.preventDefault(); drop(c.id, minFromEvent(c.id, e.clientY - 10)); }}
                onDoubleClick={(e) => { if (e.target === e.currentTarget) openNew(c.id, fromMin(minFromEvent(c.id, e.clientY))); }}>
                {over?.stage === c.id && <div className="ghost-line" style={{ top: y(fromMin(over.min)) }} />}
                {daySessions.filter((s) => s.stageId === c.id).map((s) => {
                  const t = talk(s.talkId);
                  const h = y(s.end) - y(s.start);
                  const bad = conflictIds.has(s.id);
                  return (
                    <button key={s.id} type="button" draggable className={cx("slot", drag === s.id && "is-drag", bad && "is-conflict", s.status !== "confirmada" && "is-draft")}
                      style={{ top: y(s.start) + 2, height: h - 4, ["--slot-c" as string]: color(s.talkId) }}
                      onDragStart={(e) => { setDrag(s.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDrag(null); setOver(null); }}
                      onClick={() => openSession(s)}
                      aria-label={`${t?.title}, ${s.start} a ${s.end}, ${c.name}${bad ? ", com conflito" : ""}`}>
                      <span className="slot__t ds-text-backoffice-label-sm">{bad && <Icon name="warning" />}{s.start}–{s.end}{s.status !== "confirmada" && ` · ${statusLabel(s.status)}`}</span>
                      <span className="slot__title ds-text-backoffice-label-md" style={{ WebkitLineClamp: h >= 100 ? 2 : 1 }}>{t?.title}</span>
                      {h > 76 && <span className="slot__sp">{names(s.talkId)}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      ) : (
        <DataTable label="Sessões do dia" rows={daySessions.filter((s) => !stageF || s.stageId === stageF)} loading={ss.loading} pageSize={30} defaultSort={{ key: "h", dir: "asc" }}
          onRowClick={(s) => openSession(s)} rowClass={(s) => (conflictIds.has(s.id) ? "is-selected" : undefined)} columns={[
            { key: "h", header: "Horário", width: 120, sortValue: (s) => s.start, render: (s) => <span className="nowrap">{s.start}–{s.end}</span> },
            { key: "t", header: "Palestra", width: "38%", render: (s) => <span className="person-cell__tx"><span className="ellipsis">{talk(s.talkId)?.title}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{names(s.talkId)}</span></span> },
            { key: "p", header: "Palco", sortValue: (s) => stages.items.find((x) => x.id === s.stageId)?.name ?? "", render: (s) => stages.items.find((x) => x.id === s.stageId)?.name },
            { key: "tr", header: "Território/Trilha", render: (s) => <span className="row-g nowrap"><span className="dot" style={{ background: color(s.talkId) }} />{tracks.items.find((t) => t.id === talk(s.talkId)?.trackId)?.name}</span>, hideOnMobile: true },
            { key: "s", header: "Status", width: 140, render: (s) => conflictIds.has(s.id) ? <StatusTag status="cancelada" label="Conflito" /> : <StatusTag status={s.status} /> },
          ]} />
      )}
      <p className="ds-text-backoffice-body-sm muted row-g hide-sm"><Icon name="info" size={16} />Dica: dê dois cliques num espaço vazio da grade para criar uma sessão naquele horário.</p>

      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar sessão" : "Nova sessão"} subtitle={edit?.talkId ? names(edit.talkId) : undefined}
        footer={<>{edit?.id && <Button variant="tertiary" icon="trash" className="grow" onClick={() => setDel(ss.items.find((s) => s.id === edit.id) ?? null)}>Excluir</Button>}<Button variant="tertiary" onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Salvar</Button></>}>
        {edit && <>
          {err && <Alert tone="critical" title="Não deu para salvar">{err}</Alert>}
          <Select label="Palestra" value={edit.talkId} onChange={(v) => { setEdit({ ...edit, talkId: v }); setTd(draftOf(v)); }}
            options={talks.items.filter((t) => t.status !== "cancelada" && (!scheduledTalks.has(t.id) || t.id === edit.talkId)).map((t) => ({ value: t.id, label: t.title, hint: names(t.id) }))} help="Só aparecem palestras que ainda não estão na grade." />
          {newTalk === null
            ? <button type="button" className="link ds-text-backoffice-label-sm row-g" style={{ gap: "var(--space-100)", width: "fit-content", marginTop: "calc(-1 * var(--space-200))" }} onClick={() => setNewTalk("")}><Icon name="plus" size={16} />Criar palestra nova</button>
            : <div className="row-g" style={{ alignItems: "flex-end" }}>
                <div className="grow"><TextField label="Título da nova palestra" value={newTalk} onChange={setNewTalk} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createTalk(); } }} autoFocus /></div>
                <Button variant="primary" disabled={!newTalk.trim()} onClick={createTalk}>Criar</Button><Button variant="tertiary" onClick={() => setNewTalk(null)}>Cancelar</Button>
              </div>}
          {td && (
            <div className="repeat">
              <div className="repeat__h"><span className="ds-text-backoffice-label-md row-g" style={{ gap: "var(--space-100)" }}><Icon name="presentation" size={16} />Dados da palestra</span><FormatTag format={td.format} /></div>
              <span className="ds-text-backoffice-body-sm muted">Mesmo cadastro da tela Palestras: as mudanças valem nos dois lugares.</span>
              <TextField label="Título" value={td.title} onChange={(v) => setTd({ ...td, title: v })} />
              <div className="fgrid fgrid--2">
                <Select label="Território/Trilha" value={td.trackId} onChange={(v) => setTd({ ...td, trackId: v })} options={tracks.items.map((t) => ({ value: t.id, label: t.name }))} />
                <Select label="Formato" value={td.format} onChange={(v) => setTd({ ...td, format: v })} options={formats.map((f) => ({ value: f, label: f }))} />
                <Select label="Status da palestra" value={td.status} onChange={(v) => setTd({ ...td, status: v })} options={(["rascunho", "confirmada", "cancelada"] as const).map((v) => ({ value: v, label: statusLabel(v) }))} />
              </div>
              <Toggle checked={td.published} onChange={(v) => setTd({ ...td, published: v })} label="Publicar no site" />
              <span className="ds-text-backoffice-body-sm muted">Palestrantes: {names(edit.talkId)}. Para trocar, edite em Palestras.</span>
            </div>
          )}
          <div className="fgrid fgrid--2">
            <Select label="Palco" value={edit.stageId} onChange={(v) => setEdit({ ...edit, stageId: v })} options={stages.items.filter((s) => s.status === "ativo").map((s) => ({ value: s.id, label: s.name }))} />
            <Select label="Dia" value={edit.date} onChange={(v) => setEdit({ ...edit, date: v })} options={days.map((d, i) => ({ value: d, label: `Dia ${i + 1} · ${dateShort(d)}` }))} />
            <TextField label="Início" type="time" step={900} value={edit.start} onChange={(v) => setEdit({ ...edit, start: v })} />
            <TextField label="Fim" type="time" step={900} value={edit.end} onChange={(v) => setEdit({ ...edit, end: v })} help={edit.start && edit.end ? `${toMin(edit.end) - toMin(edit.start)} minutos` : undefined} />
          </div>
          <Select label="Status da sessão" value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })} options={(["confirmada", "a-confirmar", "cancelada"] as const).map((v) => ({ value: v, label: statusLabel(v) }))} />
          <TextArea label="Observações" optional value={edit.notes} onChange={(v) => setEdit({ ...edit, notes: v })} max={300} help="Uso interno: técnica, cenografia, tradução." />
        </>}
      </Drawer>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Tirar sessão da grade?" text={<>“{del && talk(del.talkId)?.title}” sai da programação. A palestra continua cadastrada.</>} confirmLabel="Tirar da grade"
        onConfirm={() => { if (del) { ss.remove(del.id); setEdit(null); toast("Sessão removida da grade."); } }} />
    </>
  );
}
