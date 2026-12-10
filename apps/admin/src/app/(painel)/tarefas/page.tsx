"use client";
import { KanbanNav } from "@/components/admin/KanbanNav";
import { useMemo, useState } from "react";
import { db } from "@/lib/data";
import { useTeam } from "@/components/admin/AdminContext";
import type { Task, TaskStatus } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText } from "@/components/ds/DataTable";
import { Avatar, Button, Count, IconButton, PageHeader, Segmented, Tag, cx } from "@/components/ds/primitives";
import { ConfirmDialog, Drawer, useToast } from "@/components/ds/overlays";
import { MultiSelect, Select, TextArea, TextField, UploadField } from "@/components/ds/fields";
import { Priority, StatusTag, statusLabel } from "@/components/admin/status";
import { Icon } from "@/components/ds/Icon";
import { dateBR, dateShort, TODAY } from "@/lib/format";

const COLS: TaskStatus[] = ["a-fazer", "em-andamento", "em-revisao", "concluido", "cancelado"];
const PRIOS = [{ value: "urgente", label: "Urgente" }, { value: "alta", label: "Alta" }, { value: "media", label: "Média" }, { value: "baixa", label: "Baixa" }] as const;
const MODULES = ["Programação", "Palestrantes", "Patrocinadores", "Ingressos", "Camarotes", "Site", "Operação"];
const CATS = ["Conteúdo", "Marketing", "Comercial", "Produção", "Financeiro", "Operação"];
const blank = (): Omit<Task, "id"> => ({ eventId: EVENT_ID, title: "", description: "", owner: "Ana Ribeiro", participants: [], category: "Conteúdo", priority: "media", start: TODAY, due: TODAY, status: "a-fazer", module: "Programação", attachments: 0, comments: [] });
const done = (t: Task) => t.status === "concluido" || t.status === "cancelado";

export default function TasksPage() {
  const TEAM = useTeam();
  const toast = useToast();
  const tk = useCollection(db.tasks, { eventId: EVENT_ID });
  const [view, setView] = useState<"kanban" | "lista" | "calendario">("kanban");
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState("");
  const [prio, setPrio] = useState("");
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [edit, setEdit] = useState<(Omit<Task, "id"> & { id?: string }) | null>(null);
  const [comment, setComment] = useState("");
  const [del, setDel] = useState<Task | null>(null);
  const [month, setMonth] = useState("2026-12");
  const rows = useMemo(() => tk.items.filter((t) => matchText(q, t.title, t.module) && (!owner || t.owner === owner || t.participants.includes(owner)) && (!prio || t.priority === prio)), [tk.items, q, owner, prio]);

  const move = (id: string, status: TaskStatus) => {
    const t = tk.items.find((x) => x.id === id);
    if (!t || t.status === status) return;
    tk.update(id, { status });
    toast(`“${t.title}”: ${statusLabel(status)}.`, { action: { label: "Desfazer", onClick: () => tk.update(id, { status: t.status }) } });
  };
  const save = async () => {
    if (!edit?.title.trim()) return;
    if (edit.id) await tk.update(edit.id, edit); else { const { id: _i, ...r } = edit; await tk.create(r); }
    toast(edit.id ? "Tarefa atualizada." : `Tarefa criada e atribuída a ${edit.owner}.`, { icon: "check-circle" });
    setEdit(null);
  };
  const open = (t: Task) => { setComment(""); setEdit(structuredClone(t)); };

  // calendário do mês (semana começa no domingo, 6 semanas)
  const [yy, mm] = month.split("-").map(Number);
  const first = new Date(Date.UTC(yy, mm - 1, 1));
  const gridStart = new Date(first.getTime() - first.getUTCDay() * 86400000);
  const cells = Array.from({ length: 42 }).map((_, i) => new Date(gridStart.getTime() + i * 86400000).toISOString().slice(0, 10));
  const shift = (d: number) => { const n = new Date(Date.UTC(yy, mm - 1 + d, 1)); setMonth(n.toISOString().slice(0, 7)); };
  const MONTHN = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

  const card = (t: Task) => {
    const late = !done(t) && t.due < TODAY;
    return (
      <button key={t.id} type="button" draggable className={cx("kcard", drag === t.id && "is-drag")} onClick={() => open(t)}
        onDragStart={(e) => { setDrag(t.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDrag(null); setOver(null); }}
        onKeyDown={(e) => { const i = COLS.indexOf(t.status); if (e.key === "ArrowRight" && i < COLS.length - 1) { e.preventDefault(); move(t.id, COLS[i + 1]); } if (e.key === "ArrowLeft" && i > 0) { e.preventDefault(); move(t.id, COLS[i - 1]); } }}
        aria-label={`${t.title}. Prazo ${dateBR(t.due)}. Use as setas para mudar o status.`}>
        <div className="kcard__top"><span className="ds-text-backoffice-label-md" style={done(t) ? { textDecoration: t.status === "cancelado" ? "line-through" : undefined, color: "var(--color-neutral-text-secondary)" } : undefined}>{t.title}</span></div>
        <div className="kcard__meta ds-text-backoffice-body-sm">
          <Tag tone="neutral" icon={null}>{t.module}</Tag>
          <Priority p={t.priority} />
        </div>
        <div className="kcard__foot ds-text-backoffice-body-sm">
          <span className={cx("row-g", late && "late")} style={{ gap: "var(--space-100)" }}><Icon name="calendar-blank" size={16} />{late ? `Atrasada · ${dateShort(t.due)}` : dateShort(t.due)}</span>
          <span className="row-g" style={{ gap: "var(--space-200)" }}>
            {t.comments.length > 0 && <span className="row-g muted" style={{ gap: "var(--space-050)" }}><Icon name="chat-circle-dots" size={16} />{t.comments.length}</span>}
            {t.attachments > 0 && <span className="row-g muted" style={{ gap: "var(--space-050)" }}><Icon name="paperclip" size={16} />{t.attachments}</span>}
            <span className="avatars"><Avatar name={t.owner} size="sm" />{t.participants.filter((p) => p !== t.owner).map((p) => <Avatar key={p} name={p} size="sm" />)}</span>
          </span>
        </div>
      </button>
    );
  };

  return (
    <>
      <PageHeader crumbs={[{ label: "Operação" }, { label: "Tarefas" }]} title="Tarefas" description="Atividades da equipe para o SmartSummit 2027."
        actions={<Button variant="primary" icon="plus" onClick={() => setEdit(blank())}>Nova tarefa</Button>} />
      <div className="row-g" style={{ justifyContent: "space-between" }}>
        <div className="row-g">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar tarefa ou módulo" />
          <Select label="Responsável" hideLabel size="sm" value={owner} placeholder="Todos os responsáveis" options={[{ value: "", label: "Todos os responsáveis" }, ...TEAM.map((t) => ({ value: t, label: t }))]} onChange={setOwner} />
          <Select label="Prioridade" hideLabel size="sm" value={prio} placeholder="Todas as prioridades" options={[{ value: "", label: "Todas as prioridades" }, ...PRIOS]} onChange={setPrio} />
        </div>
        <Segmented label="Visualização" fit value={view} onChange={setView} items={[{ value: "kanban", label: "Kanban", icon: "kanban" }, { value: "lista", label: "Lista", icon: "list" }, { value: "calendario", label: "Calendário", icon: "calendar-blank" }]} />
      </div>

      {view === "kanban" && (<>
        <KanbanNav />
        <div className="kanban ds-text-backoffice-body-md" aria-busy={tk.loading || undefined}>
          {COLS.map((c) => {
            const list = rows.filter((t) => t.status === c).sort((a, b) => a.due.localeCompare(b.due));
            return (
              <section key={c} className={cx("kcol", over === c && "is-over")} aria-label={statusLabel(c)}
                onDragOver={(e) => { e.preventDefault(); setOver(c); }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); if (drag) move(drag, c); setDrag(null); setOver(null); }}>
                <div className="kcol__h"><h2 className="ds-text-backoffice-heading-sm">{statusLabel(c)}</h2><Count>{list.length}</Count></div>
                <div className="kcol__body" style={{ paddingTop: "var(--space-200)" }}>
                  {list.map(card)}
                  {list.length === 0 && <div className="kcol__empty ds-text-backoffice-body-sm">Nenhuma tarefa</div>}
                </div>
              </section>
            );
          })}
        </div>
      </>)}

      {view === "lista" && (
        <DataTable label="Tarefas" rows={rows} loading={tk.loading} onRowClick={open} defaultSort={{ key: "d", dir: "asc" }} rowClass={(t) => (done(t) ? "is-muted" : undefined)} selectable
          bulk={(ids, clear) => <Button size="sm" icon="check-circle" onClick={() => { ids.forEach((id) => tk.update(id, { status: "concluido" })); toast(`${ids.length} tarefas concluídas.`); clear(); }}>Concluir</Button>}
          columns={[
            { key: "t", header: "Tarefa", width: "34%", sortValue: (t) => t.title, render: (t) => <span className="person-cell__tx"><span className="ellipsis">{t.title}</span><span className="ds-text-backoffice-body-sm muted">{t.category} · {t.module}</span></span> },
            { key: "o", header: "Responsável", sortValue: (t) => t.owner, render: (t) => <span className="picked"><Avatar name={t.owner} size="sm" />{t.owner}</span> },
            { key: "p", header: "Prioridade", width: 128, sortValue: (t) => ["baixa", "media", "alta", "urgente"].indexOf(t.priority), render: (t) => <Priority p={t.priority} /> },
            { key: "d", header: "Prazo", width: 120, sortValue: (t) => t.due, render: (t) => <span style={!done(t) && t.due < TODAY ? { color: "var(--color-critical-text)" } : undefined}>{dateBR(t.due)}</span> },
            { key: "s", header: "Status", width: 150, sortValue: (t) => COLS.indexOf(t.status), render: (t) => <StatusTag status={t.status} /> },
            { key: "a", header: "", width: 64, render: (t) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><IconButton icon="trash" label={`Excluir ${t.title}`} onClick={() => setDel(t)} /></span> },
          ]} />
      )}

      {view === "calendario" && (
        <section className="panel ds-text-backoffice-body-md" aria-label="Calendário de prazos">
          <div className="mcal__head">
            <IconButton icon="caret-left" label="Mês anterior" onClick={() => shift(-1)} />
            <h2 className="ds-text-backoffice-heading-md" style={{ minWidth: 180, textAlign: "center" }}>{MONTHN[mm - 1]} de {yy}</h2>
            <IconButton icon="caret-right" label="Próximo mês" onClick={() => shift(1)} />
            <Button size="sm" variant="tertiary" onClick={() => setMonth(TODAY.slice(0, 7))}>Hoje</Button>
            <span className="ds-text-backoffice-body-sm muted" style={{ marginLeft: "auto" }}>Tarefas pelo prazo</span>
          </div>
          <div className="tbl-scroll"><div className="mcal" style={{ minWidth: 720 }}>
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <div key={d} className="mcal__wd ds-text-backoffice-label-sm">{d}</div>)}
            {cells.map((d) => {
              const list = rows.filter((t) => t.due === d);
              return (
                <div key={d} className={cx("mcal__d", !d.startsWith(month) && "is-out", d === TODAY && "is-today")}>
                  <span className="mcal__n ds-text-backoffice-label-sm">{Number(d.slice(8))}</span>
                  {list.slice(0, 3).map((t) => (
                    <button key={t.id} type="button" className={cx("mcal__ev ds-text-backoffice-body-sm", done(t) && "is-done", !done(t) && t.due < TODAY && "is-late")} onClick={() => open(t)} title={t.title}>{t.title}</button>
                  ))}
                  {list.length > 3 && <span className="ds-text-backoffice-body-sm muted">+{list.length - 3} tarefas</span>}
                </div>
              );
            })}
          </div></div>
        </section>
      )}

      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Tarefa" : "Nova tarefa"} wide
        footer={<>{edit?.id && <Button variant="tertiary" icon="trash" className="grow" onClick={() => setDel(tk.items.find((t) => t.id === edit.id) ?? null)}>Excluir</Button>}<Button variant="tertiary" onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" disabled={!edit?.title.trim()} onClick={save}>Salvar tarefa</Button></>}>
        {edit && <>
          <TextField label="Título" value={edit.title} onChange={(v) => setEdit({ ...edit, title: v })} />
          <TextArea label="Descrição" optional value={edit.description} onChange={(v) => setEdit({ ...edit, description: v })} max={800} />
          <div className="fgrid">
            <Select label="Responsável" value={edit.owner} onChange={(v) => setEdit({ ...edit, owner: v })} options={TEAM.map((t) => ({ value: t, label: t }))} />
            <Select label="Status" value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })} options={COLS.map((c) => ({ value: c, label: statusLabel(c) }))} />
            <Select label="Prioridade" value={edit.priority} onChange={(v) => setEdit({ ...edit, priority: v })} options={[...PRIOS]} />
            <TextField label="Data inicial" type="date" value={edit.start} onChange={(v) => setEdit({ ...edit, start: v })} />
            <TextField label="Prazo" type="date" value={edit.due} onChange={(v) => setEdit({ ...edit, due: v })} error={edit.due < edit.start ? "O prazo precisa ser depois da data inicial." : undefined} />
            <Select label="Categoria" value={edit.category} onChange={(v) => setEdit({ ...edit, category: v })} options={CATS.map((c) => ({ value: c, label: c }))} />
            <Select label="Módulo relacionado" value={edit.module} onChange={(v) => setEdit({ ...edit, module: v })} options={MODULES.map((c) => ({ value: c, label: c }))} />
          </div>
          <MultiSelect label="Participantes" optional values={edit.participants} onChange={(v) => setEdit({ ...edit, participants: v })} options={TEAM.filter((t) => t !== edit.owner).map((t) => ({ value: t, label: t }))} placeholder="Adicionar participante" />
          <UploadField label="Anexos" help={edit.attachments ? `${edit.attachments} arquivo(s) anexado(s)` : "Qualquer arquivo até 25 MB."} onFile={(n) => { setEdit({ ...edit, attachments: edit.attachments + 1 }); toast(`${n} anexado.`); }} />
          {edit.id && (
            <section className="stack" style={{ gap: "var(--space-300)" }}>
              <h3 className="ds-text-backoffice-heading-sm">Comentários e histórico</h3>
              <TextArea label="Novo comentário" value={comment} onChange={setComment} max={500} placeholder="Escreva um comentário para a equipe" />
              <div><Button variant="secondary" icon="chat-text" disabled={!comment.trim()} onClick={() => { const c = { id: `c_${Date.now()}`, at: `${dateBR(TODAY)} ${new Date().toTimeString().slice(0, 5)}`, user: "Ana Ribeiro", text: comment }; setEdit({ ...edit, comments: [c, ...edit.comments] }); tk.update(edit.id!, { comments: [c, ...edit.comments] }); setComment(""); toast("Comentário publicado."); }}>Comentar</Button></div>
              <div className="timeline">
                {edit.comments.map((c) => <div className="tl" key={c.id}><span className="tl__ic"><Icon name="chat-circle-dots" /></span><span className="tl__tx"><span>{c.text}</span><span className="ds-text-backoffice-body-sm muted">{c.user} · {c.at}</span></span></div>)}
                <div className="tl"><span className="tl__ic"><Icon name="plus" /></span><span className="tl__tx"><span>Tarefa criada e atribuída a {edit.owner}</span><span className="ds-text-backoffice-body-sm muted">{dateBR(edit.start)}</span></span></div>
              </div>
            </section>
          )}
        </>}
      </Drawer>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Excluir tarefa?" text={<>“{del?.title}” e os comentários serão excluídos.</>} onConfirm={() => { if (del) { tk.remove(del.id); setEdit(null); toast("Tarefa excluída."); } }} />
    </>
  );
}
