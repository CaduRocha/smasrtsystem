"use client";
import { useState } from "react";
import { db } from "@/lib/data";
import type { Contact, ContactStatus } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID } from "@/components/admin/AdminContext";
import { DataTable } from "@/components/ds/DataTable";
import { Button, DescList, IconButton, KpiPanel, PageHeader, Segmented } from "@/components/ds/primitives";
import { ConfirmDialog, Modal, useToast } from "@/components/ds/overlays";
import { Icon } from "@/components/ds/Icon";
import { StatusTag } from "@/components/admin/status";
import { num } from "@/lib/format";

type Filter = "todos" | ContactStatus;
const ORIGIN_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "page"];
const origin = (c: Contact) => {
  const t = c.tracking ?? {};
  const src = [t.utm_source, t.utm_campaign].filter(Boolean).join(" · ");
  return src || (t.gclid ? "Google Ads" : t.fbclid ? "Meta (Facebook/Instagram)" : "Direto");
};
const replyHref = (c: Contact) =>
  `mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent("SmartSummit 2027 · resposta ao seu contato")}&body=${encodeURIComponent(`Olá, ${c.name.split(" ")[0]}!\n\n\n\n---\nSua mensagem:\n${c.message}`)}`;

/** Mensagens do formulário "Fale com a gente" do site (tabela contacts). */
export default function ContactsPage() {
  const toast = useToast();
  const ct = useCollection(db.contacts, { eventId: EVENT_ID });
  const [filter, setFilter] = useState<Filter>("todos");
  const [open, setOpen] = useState<Contact | null>(null);
  const [del, setDel] = useState<Contact | null>(null);
  const count = (s: ContactStatus) => ct.items.filter((c) => c.status === s).length;
  const rows = filter === "todos" ? ct.items : ct.items.filter((c) => c.status === filter);
  const setStatus = async (c: Contact, status: ContactStatus) => {
    await ct.update(c.id, { status });
    toast(status === "respondido" ? "Marcado como respondido." : status === "arquivado" ? "Mensagem arquivada." : "Mensagem reaberta.", { icon: "check-circle" });
    setOpen(null);
  };
  return (
    <>
      <PageHeader crumbs={[{ label: "Conteúdo" }, { label: "Contatos do site" }]} title="Contatos do site"
        description="Mensagens enviadas pelo formulário “Fale com a gente” do site. Responda por e-mail e marque como respondido." />
      <KpiPanel loading={ct.loading} items={[
        { label: "Novos", value: num(count("novo")), hint: "aguardando resposta" },
        { label: "Respondidos", value: num(count("respondido")) },
        { label: "Total recebido", value: num(ct.items.length) },
      ]} />
      <DataTable label="Contatos do site" rows={rows} loading={ct.loading} onRowClick={(c) => setOpen(c)}
        toolbar={<Segmented label="Filtrar por status" value={filter} onChange={setFilter} items={[
          { value: "novo", label: `Novos (${count("novo")})` },
          { value: "respondido", label: "Respondidos" },
          { value: "arquivado", label: "Arquivados" },
          { value: "todos", label: "Todos" },
        ]} />}
        empty={{ title: "Nenhuma mensagem aqui", text: filter === "todos" ? "As mensagens do formulário do site aparecem nesta lista." : filter === "novo" ? "Tudo respondido. Veja as outras mensagens em “Todos”." : "Troque o filtro para ver outras mensagens." }}
        columns={[
          { key: "d", header: "Recebido em", width: 172, sortValue: (c) => c.createdAt.split(" ")[0].split("/").reverse().join("") + c.createdAt.split(" ")[1], render: (c) => <span className="nowrap">{c.createdAt}</span> },
          { key: "n", header: "Nome", width: "22%", sortValue: (c) => c.name, render: (c) => <span className="person-cell__tx"><span>{c.name}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{c.email}</span></span> },
          { key: "m", header: "Mensagem", render: (c) => <span className="ellipsis">{c.message}</span>, hideOnMobile: true },
          { key: "o", header: "Origem", width: 170, render: (c) => <span className="ds-text-backoffice-body-sm ellipsis">{origin(c)}</span>, hideOnMobile: true },
          { key: "s", header: "Status", width: 128, render: (c) => <StatusTag status={`contato-${c.status}`} /> },
          { key: "a", header: "", width: 96, render: (c) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><IconButton icon="eye" label={`Abrir mensagem de ${c.name}`} onClick={() => setOpen(c)} /><IconButton icon="trash" label={`Excluir mensagem de ${c.name}`} onClick={() => setDel(c)} /></span> },
        ]} />
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `Mensagem de ${open.name}` : ""} width="lg"
        footer={open && <>
          {open.status !== "arquivado"
            ? <Button variant="tertiary" onClick={() => setStatus(open, "arquivado")}>Arquivar</Button>
            : <Button variant="tertiary" onClick={() => setStatus(open, "novo")}>Reabrir</Button>}
          {open.status !== "respondido" && <Button variant="secondary" onClick={() => setStatus(open, "respondido")}>Marcar como respondido</Button>}
          <a className="btn btn--primary ds-text-backoffice-label-md" href={replyHref(open)} target="_blank" rel="noreferrer"><Icon name="envelope-simple" />Responder por e-mail</a>
        </>}>
        {open && <>
          <DescList cols={2} items={[
            { label: "Nome", value: open.name },
            { label: "E-mail", value: <a className="link" href={`mailto:${open.email}`}>{open.email}</a> },
            { label: "Empresa", value: open.company },
            { label: "Recebido em", value: open.createdAt },
            { label: "Status", value: <StatusTag status={`contato-${open.status}`} /> },
            { label: "Origem", value: origin(open) },
          ]} />
          <p className="ds-text-backoffice-body-md" style={{ whiteSpace: "pre-wrap", marginTop: 16 }}>{open.message}</p>
          {Object.keys(open.tracking ?? {}).length > 0 && (
            <DescList cols={2} items={Object.entries(open.tracking).filter(([k]) => ORIGIN_KEYS.includes(k) || k.endsWith("clid")).map(([k, v]) => ({ label: k, value: String(v) }))} />
          )}
        </>}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Excluir mensagem?" danger confirmLabel="Excluir"
        text={<>A mensagem de “{del?.name}” será apagada de vez. Para só tirar da lista, use Arquivar.</>}
        onConfirm={() => { if (!del) return; ct.remove(del.id); toast("Mensagem excluída."); }} />
    </>
  );
}
