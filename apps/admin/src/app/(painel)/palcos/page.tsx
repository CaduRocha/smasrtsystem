"use client";
import { useState } from "react";
import { db } from "@/lib/data";
import type { Stage } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID } from "@/components/admin/AdminContext";
import { DataTable } from "@/components/ds/DataTable";
import { Button, IconButton, KpiPanel, PageHeader, Progress, Toggle } from "@/components/ds/primitives";
import { ConfirmDialog, Modal, useToast } from "@/components/ds/overlays";
import { TextArea, TextField } from "@/components/ds/fields";
import { StatusTag } from "@/components/admin/status";
import { num, toMin } from "@/lib/format";

const blank = (): Omit<Stage, "id"> => ({ eventId: EVENT_ID, name: "", description: "", location: "", capacity: 0, status: "ativo" });

export default function StagesPage() {
  const toast = useToast();
  const st = useCollection(db.stages, { eventId: EVENT_ID });
  const ss = useCollection(db.sessions, { eventId: EVENT_ID });
  const [edit, setEdit] = useState<(Omit<Stage, "id"> & { id?: string }) | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [del, setDel] = useState<Stage | null>(null);
  const sessionsOf = (id: string) => ss.items.filter((s) => s.stageId === id && s.status !== "cancelada");
  // ocupação = minutos programados / (2 dias × 10h úteis)
  const occ = (id: string) => (sessionsOf(id).reduce((a, s) => a + toMin(s.end) - toMin(s.start), 0) / (2 * 600)) * 100;
  const save = async () => {
    if (!edit) return;
    const e: Record<string, string> = {};
    if (!edit.name.trim()) e.name = "Preencha o nome do palco.";
    if (edit.capacity <= 0) e.capacity = "Informe a capacidade em pessoas.";
    setErr(e);
    if (Object.keys(e).length) return;
    if (edit.id) await st.update(edit.id, edit); else { const { id: _i, ...r } = edit; await st.create(r); }
    toast(edit.id ? "Palco atualizado." : "Palco cadastrado.", { icon: "check-circle" });
    setEdit(null);
  };
  return (
    <>
      <PageHeader crumbs={[{ label: "Conteúdo" }, { label: "Palcos" }]} title="Palcos" description="Espaços onde as sessões acontecem. Cada palco vira uma coluna na grade de programação."
        actions={<Button variant="primary" icon="plus" onClick={() => { setErr({}); setEdit(blank()); }}>Novo palco</Button>} />
      <KpiPanel loading={st.loading} items={[
        { label: "Palcos ativos", value: num(st.items.filter((s) => s.status === "ativo").length) },
        { label: "Capacidade somada", value: num(st.items.filter((s) => s.status === "ativo").reduce((a, s) => a + s.capacity, 0)), hint: "pessoas sentadas" },
        { label: "Sessões programadas", value: num(ss.items.length) },
      ]} />
      <DataTable label="Palcos" rows={st.items} loading={st.loading} onRowClick={(s) => { setErr({}); setEdit({ ...s }); }} columns={[
        { key: "n", header: "Palco", width: "26%", sortValue: (s) => s.name, render: (s) => <span className="person-cell__tx"><span>{s.name}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{s.description}</span></span> },
        { key: "l", header: "Localização", render: (s) => s.location, hideOnMobile: true },
        { key: "c", header: "Capacidade", num: true, width: 120, sortValue: (s) => s.capacity, render: (s) => num(s.capacity) },
        { key: "s", header: "Sessões", num: true, width: 96, sortValue: (s) => sessionsOf(s.id).length, render: (s) => sessionsOf(s.id).length },
        { key: "o", header: "Ocupação da grade", width: 200, render: (s) => <span className="cellbar"><Progress value={occ(s.id)} label={`Ocupação de ${s.name}`} /><span className="ds-text-backoffice-body-sm nowrap">{Math.round(occ(s.id))}%</span></span>, hideOnMobile: true },
        { key: "st", header: "Status", width: 112, render: (s) => <StatusTag status={`palco-${s.status}`} /> },
        { key: "a", header: "", width: 96, render: (s) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><IconButton icon="pencil-simple" label={`Editar ${s.name}`} onClick={() => setEdit({ ...s })} /><IconButton icon="trash" label={`Excluir ${s.name}`} onClick={() => setDel(s)} /></span> },
      ]} />
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar palco" : "Novo palco"}
        footer={<><Button variant="tertiary" onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Salvar palco</Button></>}>
        {edit && <>
          <TextField label="Nome" value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} error={err.name} placeholder="Ex.: Palco 3" />
          <TextArea label="Descrição" optional value={edit.description} onChange={(v) => setEdit({ ...edit, description: v })} max={200} />
          <div className="fgrid fgrid--2">
            <TextField label="Localização" optional value={edit.location} onChange={(v) => setEdit({ ...edit, location: v })} placeholder="Pavilhão, ala, andar" />
            <TextField label="Capacidade" suffix="pessoas" value={edit.capacity || ""} onChange={(v) => setEdit({ ...edit, capacity: Number(v.replace(/\D/g, "")) })} error={err.capacity} inputMode="numeric" />
          </div>
          <Toggle checked={edit.status === "ativo"} onChange={(v) => setEdit({ ...edit, status: v ? "ativo" : "inativo" })} label="Palco ativo" description="Palcos inativos somem da grade e do site." />
        </>}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={del && sessionsOf(del.id).length ? "Palco com sessões" : "Excluir palco?"}
        text={del && sessionsOf(del.id).length ? <>“{del.name}” tem {sessionsOf(del.id).length} sessões. Mova as sessões para outro palco na Programação ou desative o palco.</> : <>“{del?.name}” será excluído.</>}
        danger={!(del && sessionsOf(del.id).length)} confirmLabel={del && sessionsOf(del.id).length ? "Desativar palco" : "Excluir"}
        onConfirm={() => { if (!del) return; if (sessionsOf(del.id).length) { st.update(del.id, { status: "inativo" }); toast("Palco desativado."); } else { st.remove(del.id); toast("Palco excluído."); } }} />
    </>
  );
}
