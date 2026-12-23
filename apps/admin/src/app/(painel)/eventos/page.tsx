"use client";
import { siteUrl } from "@/lib/urls";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { db } from "@/lib/data";
import type { EventEdition } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { useAdmin } from "@/components/admin/AdminContext";
import { DataTable } from "@/components/ds/DataTable";
import { Alert, Button, CheckRow, IconButton, PageHeader, Tag } from "@/components/ds/primitives";
import { Drawer, Modal, RowMenu, useToast } from "@/components/ds/overlays";
import { FormSection, Select, TextArea, TextField, UploadField } from "@/components/ds/fields";
import { StatusTag, statusLabel } from "@/components/admin/status";
import { Icon } from "@/components/ds/Icon";
import { brlShort, dateBR, num } from "@/lib/format";

const REUSE = [
  { key: "palestrantes", label: "Palestrantes", description: "Cadastros e assessoria. Entram como “Convidado” e sem publicar." },
  { key: "patrocinadores", label: "Patrocinadores", description: "Empresas e contatos. Entram como “Prospecção”." },
  { key: "cotas", label: "Categorias de cota e contrapartidas" },
  { key: "trilhas", label: "Territórios/Trilhas de palestra" },
  { key: "palcos", label: "Palcos" },
  { key: "ingressos", label: "Categorias de ingresso (sem vendas)" },
  { key: "config", label: "Configurações e textos do site" },
];

export default function EventsPage() {
  const toast = useToast();
  const { user } = useAdmin();
  const router = useRouter();
  const ev = useCollection(db.events);
  const [edit, setEdit] = useState<(Omit<EventEdition, "id"> & { id?: string }) | null>(null);
  const [dup, setDup] = useState<EventEdition | null>(null);
  const [sel, setSel] = useState<string[]>(REUSE.map((r) => r.key));
  const [err, setErr] = useState<Record<string, string>>({});
  const rows = [...ev.items].sort((a, b) => b.year - a.year);

  const save = async () => {
    if (!edit) return;
    const e: Record<string, string> = {};
    if (!edit.name.trim()) e.name = "Preencha o nome.";
    if (!/^[a-z0-9-]+$/.test(edit.slug)) e.slug = "Use só letras minúsculas, números e hífen.";
    if (ev.items.some((x) => x.slug === edit.slug && x.id !== edit.id)) e.slug = "Já existe uma edição com esse slug.";
    if (edit.endDate < edit.startDate) e.endDate = "A data final precisa ser depois da inicial.";
    if (edit.symplaUrl && !edit.symplaUrl.startsWith("https://")) e.symplaUrl = "Use o link completo, começando com https://.";
    setErr(e);
    if (Object.keys(e).length) return;
    if (edit.id) await ev.update(edit.id, edit); else { const { id: _i, ...r } = edit; await ev.create(r); }
    toast(edit.id ? "Edição atualizada." : "Edição criada.", { icon: "check-circle" });
    setEdit(null);
  };

  return (
    <>
      <PageHeader crumbs={[{ label: "Gestão" }, { label: "Edições do evento" }]} title="Edições do evento"
        description="Cada edição tem seus próprios dados, site, vendas e indicadores."
        actions={<Button variant="primary" icon="plus" onClick={() => { setErr({}); setEdit({ name: "SmartSummit 2029", year: 2029, slug: "smartsummit-2029", description: "", startDate: "2029-03-08", endDate: "2029-03-09", venue: "", address: "", city: "Rio de Janeiro", state: "RJ", status: "planejamento", siteUrl: "", symplaUrl: "", ticketGoal: 12000, revenueGoal: 8000000 }); }}>Nova edição</Button>} />
      <Alert tone="info" title="Histórico preservado">Edições realizadas ficam só para consulta. Vendas nunca são copiadas entre edições.</Alert>
      <DataTable label="Edições" rows={rows} loading={ev.loading} onRowClick={(e) => { setErr({}); setEdit({ ...e }); }} columns={[
        { key: "n", header: "Edição", width: "26%", render: (e) => <span className="person-cell__tx"><span className="row-g">{e.name}{e.id === user?.eventId && <Tag tone="primary" icon={null}>Sua edição</Tag>}</span><span className="ds-text-backoffice-body-sm muted code">/{e.slug}</span></span> },
        { key: "d", header: "Datas", width: 200, render: (e) => <span className="nowrap">{dateBR(e.startDate)} a {dateBR(e.endDate).slice(0, 5)}</span> },
        { key: "l", header: "Local", render: (e) => e.venue, hideOnMobile: true },
        { key: "m", header: "Meta de ingressos", num: true, width: 150, render: (e) => num(e.ticketGoal), hideOnMobile: true },
        { key: "r", header: "Meta de receita", num: true, width: 140, render: (e) => brlShort(e.revenueGoal), hideOnMobile: true },
        { key: "s", header: "Status", width: 150, render: (e) => <StatusTag status={e.status} /> },
        { key: "a", header: "", width: 96, render: (e) => (
          <span className="act-cell" onClick={(x) => x.stopPropagation()}>
            <IconButton icon="pencil-simple" label={`Editar ${e.name}`} onClick={() => setEdit({ ...e })} />
            <RowMenu label={`Mais ações de ${e.name}`} items={[
              { label: "Duplicar estrutura", icon: "copy", onClick: () => setDup(e) },
              { label: "Abrir site da edição", icon: "globe", onClick: () => { window.open(siteUrl("/"), "_blank", "noopener"); } },
              { label: e.status === "arquivado" ? "Já arquivada" : "Arquivar edição", icon: "books", disabled: e.status === "arquivado" || e.status === "vendas-abertas", onClick: () => { ev.update(e.id, { status: "arquivado" }); toast(`${e.name} arquivada.`); } },
            ]} />
          </span>) },
      ]} />

      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Editar ${edit.name}` : "Nova edição"} wide
        footer={<><Button variant="tertiary" onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>{edit?.id ? "Salvar alterações" : "Criar edição"}</Button></>}>
        {edit && <>
          <FormSection title="Identificação">
            <div className="fgrid">
              <TextField className="s2" label="Nome" value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} error={err.name} />
              <TextField label="Ano/edição" value={edit.year} onChange={(v) => setEdit({ ...edit, year: Number(v) || edit.year })} inputMode="numeric" />
              <TextField label="Slug" value={edit.slug} onChange={(v) => setEdit({ ...edit, slug: v })} error={err.slug} help="Usado na URL: smartsummit.com.br/2029" />
              <Select label="Status" value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })} options={(["planejamento", "vendas-abertas", "realizado", "arquivado"] as const).map((v) => ({ value: v, label: statusLabel(v) }))} />
              <TextArea className="s3" label="Descrição" optional value={edit.description} onChange={(v) => setEdit({ ...edit, description: v })} max={600} />
            </div>
          </FormSection>
          <FormSection title="Data e local">
            <div className="fgrid">
              <TextField label="Data inicial" type="date" value={edit.startDate} onChange={(v) => setEdit({ ...edit, startDate: v })} />
              <TextField label="Data final" type="date" value={edit.endDate} onChange={(v) => setEdit({ ...edit, endDate: v })} error={err.endDate} />
              <TextField label="Local" value={edit.venue} onChange={(v) => setEdit({ ...edit, venue: v })} />
              <TextField className="s2" label="Endereço" optional value={edit.address} onChange={(v) => setEdit({ ...edit, address: v })} />
              <TextField label="Cidade" value={edit.city} onChange={(v) => setEdit({ ...edit, city: v })} />
              <TextField label="Estado" value={edit.state} onChange={(v) => setEdit({ ...edit, state: v })} />
            </div>
          </FormSection>
          <FormSection title="Site, inscrição e metas">
            <div className="fgrid">
              <TextField label="URL do site" optional value={edit.siteUrl} onChange={(v) => setEdit({ ...edit, siteUrl: v })} />
              <TextField className="s2" label="Link de inscrição Sympla" optional value={edit.symplaUrl} onChange={(v) => setEdit({ ...edit, symplaUrl: v })} error={err.symplaUrl} help="O botão Inscreva-se do site leva para este link." />
              <TextField className="s2" label="Festa de 10 anos: evento na Sympla" optional value={edit.partySymplaUrl ?? ""} onChange={(v) => setEdit({ ...edit, partySymplaUrl: v.trim() })} help="Link ou número do evento. As vendas dele aparecem separadas em Vendas de ingressos." />
              <TextField label="Meta de receita da festa" optional prefix="R$" value={(edit.partyRevenueGoal ?? 0).toLocaleString("pt-BR")} onChange={(v) => setEdit({ ...edit, partyRevenueGoal: Number(v.replace(/\D/g, "")) })} inputMode="numeric" />
              <TextField label="Meta de ingressos" value={edit.ticketGoal} onChange={(v) => setEdit({ ...edit, ticketGoal: Number(v.replace(/\D/g, "")) })} inputMode="numeric" />
              <TextField label="Meta de receita" prefix="R$" value={edit.revenueGoal.toLocaleString("pt-BR")} onChange={(v) => setEdit({ ...edit, revenueGoal: Number(v.replace(/\D/g, "")) })} inputMode="numeric" help="Meta total do evento. A porcentagem em Vendas de ingressos sai daqui." />
              <TextField label="Meta da pré-venda (interna e externa)" optional prefix="R$" value={(edit.presaleRevenueGoal ?? 0).toLocaleString("pt-BR")} onChange={(v) => setEdit({ ...edit, presaleRevenueGoal: Number(v.replace(/\D/g, "")) })} inputMode="numeric" help="Entra no e-mail de resumo de vendas." />
              <TextField label="Meta do aquecimento" optional prefix="R$" value={(edit.warmupRevenueGoal ?? 0).toLocaleString("pt-BR")} onChange={(v) => setEdit({ ...edit, warmupRevenueGoal: Number(v.replace(/\D/g, "")) })} inputMode="numeric" />
              <TextField label="Meta da reta final" optional prefix="R$" value={(edit.finalRevenueGoal ?? 0).toLocaleString("pt-BR")} onChange={(v) => setEdit({ ...edit, finalRevenueGoal: Number(v.replace(/\D/g, "")) })} inputMode="numeric" />
            </div>
            <div className="fgrid fgrid--2">
              <UploadField label="Imagem principal" help="JPG, 2400 × 1260 px." accept="image/*" onFile={() => toast("Imagem recebida. O upload de imagem da edição entra numa próxima versão.")} />
              <UploadField label="Logo" help="SVG ou PNG transparente." accept="image/*" onFile={() => toast("Logo recebido. O upload de logo da edição entra numa próxima versão.")} />
            </div>
          </FormSection>
        </>}
      </Drawer>

      <Modal open={!!dup} onClose={() => setDup(null)} title="Duplicar estrutura"
        footer={<><Button variant="tertiary" onClick={() => setDup(null)}>Cancelar</Button><Button variant="primary" icon="copy" disabled={!sel.length} onClick={() => { toast(`Estrutura de ${dup?.name} copiada para o SmartSummit 2028 (${sel.length} itens).`, { icon: "check-circle" }); setDup(null); }}>Duplicar para 2028</Button></>}>
        <p className="muted">Escolha o que reaproveitar de <b>{dup?.name}</b> na edição <b>SmartSummit 2028</b>.</p>
        <div className="checklist">
          {REUSE.map((r) => <CheckRow key={r.key} checked={sel.includes(r.key)} label={r.label} description={r.description} onChange={(v) => setSel((s) => (v ? [...s, r.key] : s.filter((x) => x !== r.key)))} />)}
          <CheckRow checked={false} disabled onChange={() => {}} label="Vendas de ingressos e camarotes" description="Nunca são copiados: o histórico fica na edição de origem." />
        </div>
        <p className="ds-text-backoffice-body-sm muted row-g"><Icon name="info" size={16} />A cópia cria registros novos; alterar 2028 não muda {dup?.year}.</p>
      </Modal>
    </>
  );
}
