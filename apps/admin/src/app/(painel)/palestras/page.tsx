"use client";
import { useMemo, useState } from "react";
import { useAdmin } from "@/components/admin/AdminContext";
import { stageClash, withinEvent } from "@/lib/schedule";
import { fromMin, toMin } from "@/lib/format";
import { db } from "@/lib/data";
import type { Talk, TalkSpeakerRole, TalkStatus, Track } from "@/lib/data/types";
import { Kanban } from "@/components/admin/Kanban";
import { useCollection } from "@/lib/use-collection";
import { addFormat, useFormats } from "@/lib/formats";
import { EVENT_ID } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText, type Column } from "@/components/ds/DataTable";
import { Alert, Button, IconButton, PageHeader, Tabs, Tag, Toggle } from "@/components/ds/primitives";
import { ConfirmDialog, Drawer, Modal, RowMenu, useToast } from "@/components/ds/overlays";
import { FormSection, Select, TagInput, TextArea, TextField } from "@/components/ds/fields";
import { FormatTag, PublishedTag, StatusTag, statusLabel } from "@/components/admin/status";
import { seriesColor } from "@/components/ds/charts";
import { Icon } from "@/components/ds/Icon";
import { Portrait } from "@/components/art";
import { dateShort } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";

const ROLES: { value: TalkSpeakerRole; label: string }[] = [{ value: "principal", label: "Palestrante principal" }, { value: "palestrante", label: "Palestrante" }, { value: "moderador", label: "Moderador" }];
const blank = (trackId: string): Omit<Talk, "id"> => ({ eventId: EVENT_ID, title: "", description: "", theme: "", trackId, format: "Palestra", status: "rascunho", published: false, speakers: [] });

export default function TalksPage() {
  const toast = useToast();
  const talks = useCollection(db.talks, { eventId: EVENT_ID });
  const tracks = useCollection(db.tracks, { eventId: EVENT_ID });
  const speakers = useCollection(db.speakers, { eventId: EVENT_ID });
  const sessions = useCollection(db.sessions, { eventId: EVENT_ID });
  const stages = useCollection(db.stages, { eventId: EVENT_ID });
  const sponsors = useCollection(db.sponsors, { eventId: EVENT_ID });
  const [tab, setTab] = useState<"palestras" | "kanban" | "trilhas">("palestras");
  const { event } = useAdmin();
  const days = event ? [event.startDate, event.endDate] : ["2027-03-04", "2027-03-05"];
  /** Horário na programação, editado junto com a palestra (a sessão é a mesma da tela Programação). */
  const [slot, setSlot] = useState<{ date: string; start: string; end: string } | null>(null);
  const FORMATS = useFormats();
  const [quickFmt, setQuickFmt] = useState<string | null>(null);
  const createFormat = () => {
    if (!edit || !quickFmt?.trim()) return;
    if (!addFormat(quickFmt)) { toast("Já existe um formato com esse nome.", { icon: "warning-circle" }); return; }
    setEdit({ ...edit, format: quickFmt.trim() });
    toast(`Formato “${quickFmt.trim()}” criado e selecionado.`, { icon: "check-circle" });
    setQuickFmt(null);
  };
  const [quickTrack, setQuickTrack] = useState<{ name: string; color: number } | null>(null);
  const [q, setQ] = useState("");
  const [track, setTrack] = useState("");
  const [fmt, setFmt] = useState("");
  const [tagF, setTagF] = useState("");
  const [edit, setEdit] = useState<(Omit<Talk, "id"> & { id?: string }) | null>(null);
  const [err, setErr] = useState("");
  const [del, setDel] = useState<Talk | null>(null);
  const [trEdit, setTrEdit] = useState<(Omit<Track, "id"> & { id?: string }) | null>(null);
  const [trDel, setTrDel] = useState<Track | null>(null);

  const trackOf = (id: string) => tracks.items.find((t) => t.id === id);
  const sessionOf = (id: string) => sessions.items.find((s) => s.talkId === id);
  const spName = (id: string) => speakers.items.find((s) => s.id === id)?.name ?? "—";
  const stageName = (id?: string) => stages.items.find((x) => x.id === id)?.name;
  const sponsorName = (id?: string) => sponsors.items.find((x) => x.id === id)?.company;
  const setStatus = (t: Talk, st: TalkStatus) => {
    if (t.status === st) return;
    if (st === "confirmada" && !t.speakers.some((x) => x.role !== "moderador")) { toast(`“${t.title}” precisa de um palestrante para ser confirmada.`, { icon: "warning-circle" }); return; }
    const prev = t.status;
    talks.update(t.id, { status: st });
    toast(`“${t.title}”: ${statusLabel(st)}.`, { action: { label: "Desfazer", onClick: () => talks.update(t.id, { status: prev }) } });
  };
  const createQuickTrack = async () => {
    if (!quickTrack?.name.trim() || !edit) return;
    if (tracks.items.some((t) => t.name.toLowerCase() === quickTrack.name.trim().toLowerCase())) { toast("Já existe um território/trilha com esse nome.", { icon: "warning-circle" }); return; }
    const t = await tracks.create({ eventId: EVENT_ID, name: quickTrack.name.trim(), description: "", color: quickTrack.color });
    setEdit({ ...edit, trackId: t.id });
    setQuickTrack(null);
    toast(`Território/trilha “${t.name}” criado e selecionado.`, { icon: "check-circle" });
  };
  // Tags da edição: as que alguma palestra usa (mais as do cadastro aberto), em ordem alfabética
  const allTags = useMemo(() => [...new Set([...talks.items.flatMap((t) => t.tags ?? []), ...(edit?.tags ?? [])])].sort((a, b) => a.localeCompare(b, "pt-BR")), [talks.items, edit?.tags]);
  const rows = useMemo(() => talks.items.filter((t) => matchText(q, t.title, t.theme, ...(t.tags ?? []), ...t.speakers.map((s) => spName(s.speakerId))) && (!track || t.trackId === track) && (!fmt || t.format === fmt) && (!tagF || (t.tags ?? []).includes(tagF))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [talks.items, q, track, fmt, tagF, speakers.items]);
  const tagFilter = allTags.length > 0 && <Select label="Tag" hideLabel size="sm" value={tagF} placeholder="Todas as tags" options={[{ value: "", label: "Todas as tags" }, ...allTags.map((t) => ({ value: t, label: t }))]} onChange={setTagF} />;

  const cols: Column<Talk>[] = [
    { key: "title", header: "Palestra", width: "34%", sortValue: (t) => t.title, render: (t) => (
      <span className="person-cell__tx"><span className="ellipsis">{t.title}</span>
        <span className="ds-text-backoffice-body-sm muted ellipsis">{t.speakers.length ? t.speakers.map((s) => spName(s.speakerId) + (s.role === "moderador" ? " (mod.)" : "")).join(", ") : "Sem palestrante"}{t.sponsorId ? ` · Patrocínio ${sponsorName(t.sponsorId)}` : ""}</span>
        {(t.tags?.length ?? 0) > 0 && <span className="chips" style={{ marginTop: "var(--space-100)" }}>{t.tags!.map((g) => <Tag key={g} tone="neutral" icon={null}>{g}</Tag>)}</span>}</span>
    ) },
    { key: "track", header: "Território/Trilha", width: 190, sortValue: (t) => trackOf(t.trackId)?.name ?? "", hideOnMobile: true, render: (t) => (
      <span className="row-g nowrap" style={{ flexWrap: "nowrap", minWidth: 0 }}><span className="dot" style={{ background: seriesColor((trackOf(t.trackId)?.color ?? 1) - 1), flex: "none" }} /><span className="ellipsis">{trackOf(t.trackId)?.name}</span></span>) },
    { key: "fmt", header: "Formato", width: 112, sortValue: (t) => t.format, render: (t) => <FormatTag format={t.format} />, hideOnMobile: true },
    { key: "when", header: "Sessão", width: 168, sortValue: (t) => { const s = sessionOf(t.id); return s ? s.date + s.start : "z"; }, render: (t) => {
      const s = sessionOf(t.id);
      return s ? <span className="person-cell__tx"><span className="nowrap">{dateShort(s.date)} · {s.start}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{stageName(s.stageId)}</span></span>
        : <span className="person-cell__tx"><span className="muted">Sem horário</span>{t.stageId && <span className="ds-text-backoffice-body-sm muted ellipsis">Previsto: {stageName(t.stageId)}</span>}</span>;
    } },
    { key: "status", header: "Status", width: 136, sortValue: (t) => t.status, render: (t) => <StatusTag status={t.status} /> },
    { key: "pub", header: "Site", width: 112, render: (t) => <PublishedTag published={t.published} /> },
    { key: "act", header: "", width: 96, render: (t) => (
      <span className="act-cell" onClick={(e) => e.stopPropagation()}>
        <IconButton icon="pencil-simple" label={`Editar ${t.title}`} onClick={() => openTalk(t)} />
        <RowMenu label={`Mais ações de ${t.title}`} items={[
          { label: t.published ? "Despublicar" : "Publicar no site", icon: t.published ? "eye-slash" : "globe", onClick: () => { talks.update(t.id, { published: !t.published }); toast(t.published ? "Palestra ocultada do site." : "Palestra publicada no site."); } },
          { label: "Duplicar", icon: "copy", onClick: async () => { const { id: _i, ...rest } = t; await talks.create({ ...rest, title: `${t.title} (cópia)`, published: false, status: "rascunho" }); toast("Palestra duplicada como rascunho."); } },
          { label: "Excluir", icon: "trash", danger: true, onClick: () => setDel(t) },
        ]} />
      </span>) },
  ];

  const openTalk = (t: Talk | null) => {
    setErr(""); setQuickTrack(null); setQuickFmt(null);
    if (!t) { setEdit(blank(tracks.items[0]?.id ?? "")); setSlot(null); return; }
    const s = sessionOf(t.id);
    setEdit({ ...structuredClone(t), stageId: s?.stageId ?? t.stageId });
    setSlot(s ? { date: s.date, start: s.start, end: s.end } : null);
  };
  const save = async () => {
    if (!edit) return;
    if (!edit.title.trim()) return setErr("Preencha o título da palestra.");
    if (edit.status === "confirmada" && !edit.speakers.some((s) => s.role !== "moderador")) return setErr("Uma palestra confirmada precisa de ao menos um palestrante.");
    const cur = edit.id ? sessionOf(edit.id) : undefined;
    if (slot) {
      if (!edit.stageId) return setErr("Para colocar na programação, escolha o palco.");
      if (!withinEvent(slot, days[0], days[days.length - 1])) return setErr("O horário precisa estar entre 08:00 e 20:00, nos dias do evento, e o fim depois do início.");
      const clash = stageClash({ id: cur?.id ?? "", stageId: edit.stageId, ...slot }, sessions.items);
      if (clash) return setErr(`O ${stageName(edit.stageId)} já tem “${talks.items.find((t) => t.id === clash.talkId)?.title}” das ${clash.start} às ${clash.end}. Escolha outro horário ou palco.`);
    }
    let id = edit.id;
    if (id) await talks.update(id, edit);
    else { const { id: _i, ...rest } = edit; id = (await talks.create(rest)).id; }
    // Palestra e Programação usam a mesma sessão: o que muda aqui aparece na grade
    if (slot && id) {
      const data = { stageId: edit.stageId!, date: slot.date, start: slot.start, end: slot.end };
      if (cur) await sessions.update(cur.id, data);
      else await sessions.create({ eventId: EVENT_ID, talkId: id, ...data, status: edit.status === "confirmada" ? "confirmada" : "a-confirmar", notes: "" });
    } else if (!slot && cur) {
      await sessions.remove(cur.id);
    }
    if (cur && edit.status === "cancelada" && cur.status !== "cancelada" && slot) await sessions.update(cur.id, { status: "cancelada" });
    toast(edit.id ? "Palestra atualizada." : "Palestra cadastrada.", { icon: "check-circle" });
    setEdit(null);
  };
  const free = speakers.items.filter((s) => !edit?.speakers.some((x) => x.speakerId === s.id));

  return (
    <>
      <PageHeader crumbs={[{ label: "Conteúdo" }, { label: "Palestras" }]} title="Palestras" description="Conteúdos da edição, independentes da grade. Uma palestra pode ter vários palestrantes."
        actions={tab !== "trilhas"
          ? <><Button className="hide-sm" icon="download-simple" onClick={() => { downloadCsv("palestras-2027.csv", ["Título", "Território/Trilha", "Formato", "Tags", "Palestrantes", "Status"], rows.map((t) => [t.title, trackOf(t.trackId)?.name, t.format, (t.tags ?? []).join(", "), t.speakers.map((s) => spName(s.speakerId)).join(", "), statusLabel(t.status)])); toast("Palestras exportadas em CSV."); }}>Exportar</Button>
            <Button variant="primary" icon="plus" onClick={() => openTalk(null)}>Nova palestra</Button></>
          : <Button variant="primary" icon="plus" onClick={() => setTrEdit({ eventId: EVENT_ID, name: "", description: "", color: (tracks.items.length % 8) + 1 })}>Novo território/trilha</Button>} />
      <Tabs label="Visões" value={tab} onChange={setTab} items={[{ value: "palestras", label: "Palestras", count: talks.items.length }, { value: "kanban", label: "Kanban" }, { value: "trilhas", label: "Territórios/Trilhas", count: tracks.items.length }]} />

      {tab === "kanban" && (
        <>
          <div className="row-g">
            <SearchInput value={q} onChange={setQ} placeholder="Buscar por título, tema, tag ou palestrante" />
            <Select label="Território/Trilha" hideLabel size="sm" value={track} placeholder="Todos os territórios/trilhas" options={[{ value: "", label: "Todos os territórios/trilhas" }, ...tracks.items.map((t) => ({ value: t.id, label: t.name }))]} onChange={setTrack} />
            <Select label="Formato" hideLabel size="sm" value={fmt} placeholder="Todos os formatos" options={[{ value: "", label: "Todos os formatos" }, ...FORMATS.map((f) => ({ value: f, label: f }))]} onChange={setFmt} />
            {tagFilter}
          </div>
          <Kanban cols={[{ id: "rascunho", label: "Rascunho", icon: "pencil-simple" }, { id: "confirmada", label: "Confirmada", icon: "check-circle" }, { id: "cancelada", label: "Cancelada", icon: "x-circle" }]}
            items={rows} colOf={(t) => t.status} onMove={(id, col) => { const t = talks.items.find((x) => x.id === id); if (t) setStatus(t, col as TalkStatus); }}
            onOpen={(t) => openTalk(t)} label={(t) => t.title}
            sum={(list) => `${list.filter((t) => t.published).length} no site · ${list.filter((t) => !sessionOf(t.id)).length} sem horário`}
            card={(t) => {
              const s = sessionOf(t.id);
              return <>
                <span className="ds-text-backoffice-label-md" style={{ textWrap: "balance" }}>{t.title}</span>
                <span className="ds-text-backoffice-body-sm muted">{t.speakers.length ? t.speakers.map((x) => spName(x.speakerId)).join(", ") : "Sem palestrante"}</span>
                <div className="kcard__meta ds-text-backoffice-body-sm">
                  <FormatTag format={t.format} />
                  <span className="row-g nowrap" style={{ gap: "var(--space-100)" }}><span className="dot" style={{ background: seriesColor((trackOf(t.trackId)?.color ?? 1) - 1) }} />{trackOf(t.trackId)?.name}</span>
                </div>
                <div className="kcard__foot ds-text-backoffice-body-sm">
                  <span className="row-g muted" style={{ gap: "var(--space-100)" }}><Icon name="microphone-stage" />{stageName(s?.stageId ?? t.stageId) ?? "Sem palco"}{s ? ` · ${dateShort(s.date)} ${s.start}` : ""}</span>
                  {t.sponsorId && <span className="row-g muted" style={{ gap: "var(--space-100)" }} title={`Patrocínio ${sponsorName(t.sponsorId)}`}><Icon name="handshake" />{sponsorName(t.sponsorId)}</span>}
                </div>
              </>;
            }} />
        </>
      )}

      {tab === "kanban" ? null : tab === "palestras" ? (
        <DataTable label="Palestras" rows={rows} columns={cols} loading={talks.loading || speakers.loading} onRowClick={(t) => openTalk(t)}
          defaultSort={{ key: "when", dir: "asc" }}
          toolbar={<>
            <SearchInput value={q} onChange={setQ} placeholder="Buscar por título, tema, tag ou palestrante" />
            <Select label="Território/Trilha" hideLabel size="sm" value={track} placeholder="Todos os territórios/trilhas" options={[{ value: "", label: "Todos os territórios/trilhas" }, ...tracks.items.map((t) => ({ value: t.id, label: t.name }))]} onChange={setTrack} />
            <Select label="Formato" hideLabel size="sm" value={fmt} placeholder="Todos os formatos" options={[{ value: "", label: "Todos os formatos" }, ...FORMATS.map((f) => ({ value: f, label: f }))]} onChange={setFmt} />
            {tagFilter}
          </>} />
      ) : (
        <DataTable label="Territórios/Trilhas" rows={tracks.items} loading={tracks.loading} pageSize={12} onRowClick={(t) => setTrEdit({ ...t })}
          columns={[
            { key: "n", header: "Território/Trilha", sortValue: (t) => t.name, render: (t) => <span className="row-g nowrap"><span className="dot" style={{ background: seriesColor(t.color - 1) }} />{t.name}</span> },
            { key: "d", header: "Descrição", width: "46%", render: (t) => <span className="muted">{t.description}</span>, hideOnMobile: true },
            { key: "c", header: "Palestras", num: true, width: 104, sortValue: (t) => talks.items.filter((x) => x.trackId === t.id).length, render: (t) => talks.items.filter((x) => x.trackId === t.id).length },
            { key: "a", header: "", width: 96, render: (t) => (
              <span className="act-cell" onClick={(e) => e.stopPropagation()}>
                <IconButton icon="pencil-simple" label={`Editar ${t.name}`} onClick={() => setTrEdit({ ...t })} />
                <IconButton icon="trash" label={`Excluir ${t.name}`} onClick={() => setTrDel(t)} />
              </span>) },
          ]} />
      )}

      <Drawer open={!!edit} onClose={() => { setEdit(null); setQuickTrack(null); }} title={edit?.id ? "Editar palestra" : "Nova palestra"} wide
        footer={<><Button variant="tertiary" onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>{edit?.id ? "Salvar alterações" : "Cadastrar palestra"}</Button></>}>
        {edit && <>
          {err && <Alert tone="critical" title="Não deu para salvar">{err}</Alert>}
          <FormSection title="Conteúdo">
            <div className="fgrid">
              <TextField className="s3" label="Título" value={edit.title} onChange={(v) => setEdit({ ...edit, title: v })} />
              <TextArea className="s3" label="Descrição" optional value={edit.description} onChange={(v) => setEdit({ ...edit, description: v })} max={800} />
              <TextField label="Tema" optional value={edit.theme} onChange={(v) => setEdit({ ...edit, theme: v })} />
              <div className="stack" style={{ gap: "var(--space-100)" }}>
                <Select label="Formato" value={edit.format} onChange={(v) => setEdit({ ...edit, format: v })} options={FORMATS.map((f) => ({ value: f, label: f }))} />
                {quickFmt === null
                  ? <button type="button" className="link ds-text-backoffice-label-sm row-g" style={{ gap: "var(--space-100)", width: "fit-content" }} onClick={() => setQuickFmt("")}><Icon name="plus" size={16} />Novo formato</button>
                  : <div className="row-g" style={{ alignItems: "flex-end", gap: "var(--space-200)", flexWrap: "nowrap" }}>
                      <div className="grow" style={{ flex: "1 1 0", minWidth: 0 }}><TextField label="Nome do formato" value={quickFmt} onChange={(v) => setQuickFmt(v.slice(0, 30))} placeholder="Ex.: Masterclass" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createFormat(); } if (e.key === "Escape") setQuickFmt(null); }} autoFocus /></div>
                      <Button variant="primary" disabled={!quickFmt.trim()} onClick={createFormat}>Criar</Button>
                      <IconButton icon="x" label="Cancelar novo formato" onClick={() => setQuickFmt(null)} />
                    </div>}
              </div>
              <div className="stack s1" style={{ gap: "var(--space-100)" }}>
                <Select label="Território/Trilha" value={edit.trackId} onChange={(v) => setEdit({ ...edit, trackId: v })} options={tracks.items.map((t) => ({ value: t.id, label: t.name }))} />
                {!quickTrack && <button type="button" className="link ds-text-backoffice-label-sm row-g" style={{ gap: "var(--space-100)", width: "fit-content" }} onClick={() => setQuickTrack({ name: "", color: (tracks.items.length % 8) + 1 })}><Icon name="plus" size={16} />Novo território/trilha</button>}
              </div>
              <TagInput className="s3" label="Tags da palestra" optional values={edit.tags ?? []} onChange={(v) => setEdit({ ...edit, tags: v })} suggestions={allTags}
                onCreate={(t) => toast(`Tag “${t}” criada e adicionada.`, { icon: "check-circle" })}
                help="Digite para buscar. Se a tag não existir, aperte Enter para criar. Ex.: IA, Investimentos, Cases." />
            </div>
            {quickTrack && (
              <div className="repeat quick-track">
                <div className="repeat__h"><span className="ds-text-backoffice-label-md">Novo território/trilha</span><Button size="sm" variant="tertiary" icon="x" onClick={() => setQuickTrack(null)}>Cancelar</Button></div>
                <div className="row-g" style={{ alignItems: "flex-end", gap: "var(--space-400)" }}>
                  <div className="grow"><TextField label="Nome do território/trilha" value={quickTrack.name} onChange={(v) => setQuickTrack({ ...quickTrack, name: v.slice(0, 40) })} placeholder="Ex.: Agronegócio" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createQuickTrack(); } }} autoFocus /></div>
                  <div className="field"><span className="ds-text-backoffice-label-md">Cor</span>
                    <div className="row-g" style={{ gap: 0 }}>{Array.from({ length: 8 }).map((_, i) => (
                      <button key={i} type="button" className="ib" aria-label={`Cor ${i + 1}`} aria-pressed={quickTrack.color === i + 1} onClick={() => setQuickTrack({ ...quickTrack, color: i + 1 })}>
                        <span className="dot" style={{ background: seriesColor(i), width: 14, height: 14 }} />
                      </button>))}</div>
                  </div>
                  <Button variant="primary" icon="check" disabled={!quickTrack.name.trim()} onClick={createQuickTrack}>Criar e usar</Button>
                </div>
                <span className="ds-text-backoffice-body-sm muted">A descrição pode ser completada depois na aba Territórios/Trilhas.</span>
              </div>
            )}
          </FormSection>
          <FormSection title="Palco e programação" description="É a mesma sessão da tela Programação: o que você mudar aqui aparece na grade, e vice-versa.">
            <div className="fgrid">
              <Select label="Palco" optional={!slot} value={edit.stageId ?? ""} placeholder="Selecione o palco" onChange={(v) => setEdit({ ...edit, stageId: v || undefined })} options={[{ value: "", label: "Sem palco definido" }, ...stages.items.filter((x) => x.status === "ativo").map((x) => ({ value: x.id, label: x.name, hint: `${x.capacity} lugares` }))]} />
              <Select label="Patrocinador" optional value={edit.sponsorId ?? ""} placeholder="Sem patrocínio" onChange={(v) => setEdit({ ...edit, sponsorId: v || undefined })} options={[{ value: "", label: "Sem patrocínio" }, ...sponsors.items.map((x) => ({ value: x.id, label: x.company }))]} help="O nome aparece junto da palestra." />
            </div>
            {slot ? (
              <div className="repeat">
                <div className="repeat__h"><span className="ds-text-backoffice-label-md row-g" style={{ gap: "var(--space-100)" }}><Icon name="calendar-blank" size={16} />Horário na programação</span>
                  <Button size="sm" variant="tertiary" icon="x" onClick={() => setSlot(null)}>Tirar da grade</Button></div>
                <div className="fgrid">
                  <Select label="Dia" value={slot.date} onChange={(v) => setSlot({ ...slot, date: v })} options={days.map((d, i) => ({ value: d, label: `Dia ${i + 1} · ${dateShort(d)}` }))} />
                  <TextField label="Início" type="time" step={900} value={slot.start} onChange={(v) => setSlot({ ...slot, start: v, end: v && slot.end && toMin(slot.end) <= toMin(v) ? fromMin(toMin(v) + 45) : slot.end })} />
                  <TextField label="Fim" type="time" step={900} value={slot.end} onChange={(v) => setSlot({ ...slot, end: v })} help={slot.start && slot.end ? `${toMin(slot.end) - toMin(slot.start)} minutos` : undefined} />
                </div>
              </div>
            ) : (
              <div className="row-g" style={{ justifyContent: "space-between" }}>
                <span className="ds-text-backoffice-body-sm muted row-g" style={{ gap: "var(--space-100)" }}><Icon name="info" size={16} />Sem horário: a palestra não aparece na programação do site.</span>
                <Button size="sm" icon="calendar-blank" onClick={() => setSlot({ date: days[0], start: "09:00", end: "09:45" })}>Colocar na programação</Button>
              </div>
            )}
          </FormSection>
          <FormSection title="Palestrantes" description="Defina quem é o palestrante principal e quem modera.">
            {edit.speakers.length === 0 && <p className="muted ds-text-backoffice-body-sm">Nenhum palestrante vinculado.</p>}
            {edit.speakers.map((s, i) => {
              const sp = speakers.items.find((x) => x.id === s.speakerId);
              return (
                <div className="file" key={s.speakerId} style={{ border: "var(--border-width-025) solid var(--color-neutral-border)", borderRadius: "var(--radius-surface)" }}>
                  <span className="thumb"><Portrait seed={sp?.photoSeed ?? 1} /></span>
                  <span className="file__tx"><span>{sp?.name}</span><span className="ds-text-backoffice-body-sm muted">{sp?.role} · {sp?.company}</span></span>
                  <Select label="Papel" hideLabel size="sm" value={s.role} options={ROLES} onChange={(v) => setEdit({ ...edit, speakers: edit.speakers.map((x, j) => (j === i ? { ...x, role: v } : x)) })} />
                  <IconButton icon="x" label={`Remover ${sp?.name}`} onClick={() => setEdit({ ...edit, speakers: edit.speakers.filter((_, j) => j !== i) })} />
                </div>
              );
            })}
            <Select label="Adicionar palestrante" value="" placeholder="Buscar e adicionar palestrante" options={free.map((s) => ({ value: s.id, label: s.name, hint: `${s.role} · ${s.company}` }))}
              onChange={(v) => setEdit({ ...edit, speakers: [...edit.speakers, { speakerId: v, role: edit.speakers.length ? "palestrante" : "principal" }] })} />
          </FormSection>
          <FormSection title="Status e publicação">
            <div className="fgrid"><Select label="Status" value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })} options={(["rascunho", "confirmada", "cancelada"] as const).map((v) => ({ value: v, label: statusLabel(v) }))} /></div>
            <Toggle checked={edit.published} onChange={(v) => setEdit({ ...edit, published: v })} label="Publicar no site" description="Aparece na programação pública quando tiver horário." />
          </FormSection>
        </>}
      </Drawer>

      <Modal open={!!trEdit} onClose={() => setTrEdit(null)} title={trEdit?.id ? "Editar território/trilha" : "Novo território/trilha"}
        footer={<><Button variant="tertiary" onClick={() => setTrEdit(null)}>Cancelar</Button><Button variant="primary" disabled={!trEdit?.name.trim()} onClick={async () => {
          if (!trEdit) return;
          if (trEdit.id) await tracks.update(trEdit.id, trEdit); else { const { id: _i, ...r } = trEdit; await tracks.create(r); }
          toast("Território/trilha salvo."); setTrEdit(null);
        }}>Salvar território/trilha</Button></>}>
        {trEdit && <>
          <TextField label="Nome" value={trEdit.name} onChange={(v) => setTrEdit({ ...trEdit, name: v })} />
          <TextArea label="Descrição" optional value={trEdit.description} onChange={(v) => setTrEdit({ ...trEdit, description: v })} max={200} />
          <div className="field"><span className="ds-text-backoffice-label-md">Cor</span>
            <div className="row-g">{Array.from({ length: 8 }).map((_, i) => (
              <button key={i} type="button" className="ib" aria-label={`Cor ${i + 1}`} aria-pressed={trEdit.color === i + 1} onClick={() => setTrEdit({ ...trEdit, color: i + 1 })}>
                <span className="dot" style={{ background: seriesColor(i), width: 16, height: 16 }} />
              </button>))}</div>
            <span className="ds-text-backoffice-body-sm muted row-g"><Icon name="info" size={16} />Cor usada na grade e no site para identificar o território/trilha.</span>
          </div>
        </>}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Excluir palestra?" text={<>“{del?.title}” sai da grade e do site. Essa ação não pode ser desfeita.</>}
        onConfirm={() => { if (del) { talks.remove(del.id); const s = sessionOf(del.id); if (s) sessions.remove(s.id); toast("Palestra excluída."); } }} />
      <ConfirmDialog open={!!trDel} onClose={() => setTrDel(null)} title="Excluir território/trilha?"
        text={trDel && talks.items.some((t) => t.trackId === trDel.id) ? <>O território/trilha “{trDel.name}” tem palestras. Mova as palestras para outro território/trilha antes de excluir.</> : <>O território/trilha “{trDel?.name}” será excluído.</>}
        confirmLabel={trDel && talks.items.some((t) => t.trackId === trDel.id) ? "Entendi" : "Excluir"} danger={!(trDel && talks.items.some((t) => t.trackId === trDel.id))}
        onConfirm={() => { if (trDel && !talks.items.some((t) => t.trackId === trDel.id)) { tracks.remove(trDel.id); toast("Território/trilha excluído."); } }} />
    </>
  );
}
