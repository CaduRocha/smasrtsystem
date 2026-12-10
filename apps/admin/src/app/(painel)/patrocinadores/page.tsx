"use client";
import { useMemo, useState } from "react";
import { db } from "@/lib/data";
import type { Sponsor, SponsorCategory, SponsorFile } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText, type Column } from "@/components/ds/DataTable";
import { Alert, Button, DescList, IconButton, KpiPanel, PageHeader, Progress, Tabs, Tag, Toggle } from "@/components/ds/primitives";
import { ConfirmDialog, Drawer, Modal, RowMenu, useToast } from "@/components/ds/overlays";
import { FormSection, Select, TextArea, TextField, UploadField } from "@/components/ds/fields";
import { PublishedTag, StatusTag, statusLabel } from "@/components/admin/status";
import { ImportWizard, type ImportConfig } from "@/components/admin/ImportWizard";
import { SponsorLogo } from "@/components/art";
import { Icon } from "@/components/ds/Icon";
import { brl, brlShort, dateBR, num, waLink, TODAY } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { useTeam } from "@/components/admin/AdminContext";

const STATUS = (["prospeccao", "negociacao", "contrato-assinado", "pago"] as const).map((v) => ({ value: v, label: statusLabel(v) }));
const FILE_KINDS = ["Logo", "Backdrop", "Manual da marca", "Contrato", "Outros"] as const;
const SPECS: Record<string, string> = {
  Logo: "SVG ou PNG transparente, mínimo 1200 × 600 px, até 2 MB.",
  Backdrop: "PDF vetorial ou PNG 300 dpi, 6000 × 3000 px, até 50 MB.",
  "Manual da marca": "PDF, até 20 MB.",
  Contrato: "PDF assinado, até 10 MB.",
  Outros: "PDF, PNG, JPG ou ZIP, até 50 MB.",
};
const blank = (catId: string): Omit<Sponsor, "id"> => ({
  eventId: EVENT_ID, company: "", cnpj: "", contactName: "", email: "", whatsapp: "", salesRep: "Pedro Salles", description: "", notes: "",
  categoryId: catId, website: "", value: 0, status: "prospeccao", published: false, logoStyle: Math.floor(Math.random() * 6), files: [], history: [],
});
const Logo = ({ s }: { s: Sponsor }) => <span className="logo-chip">{s.logoUrl ? <img src={s.logoUrl} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <SponsorLogo name={s.company} style={s.logoStyle} color="var(--color-neutral-text)" />}</span>;

export default function SponsorsPage() {
  const TEAM = useTeam();
  const toast = useToast();
  const sp = useCollection(db.sponsors, { eventId: EVENT_ID });
  const cats = useCollection(db.sponsorCategories, { eventId: EVENT_ID });
  const [tab, setTab] = useState<"lista" | "cotas">("lista");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [st, setSt] = useState("");
  const [view, setView] = useState<Sponsor | null>(null);
  const [edit, setEdit] = useState<(Omit<Sponsor, "id"> & { id?: string }) | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [del, setDel] = useState<Sponsor | null>(null);
  const [imp, setImp] = useState(false);
  const [fileKind, setFileKind] = useState<SponsorFile["kind"]>("Logo");
  const [fileErr, setFileErr] = useState("");
  const [catEdit, setCatEdit] = useState<SponsorCategory | null>(null);

  const catName = (id: string) => cats.items.find((c) => c.id === id)?.name ?? "—";
  const catOrder = (id: string) => cats.items.find((c) => c.id === id)?.order ?? 99;
  const rows = useMemo(() => sp.items.filter((s) => matchText(q, s.company, s.contactName, s.salesRep) && (!cat || s.categoryId === cat) && (!st || s.status === st)), [sp.items, q, cat, st]);
  const closed = sp.items.filter((s) => s.status === "pago" || s.status === "contrato-assinado");

  const log = (s: Sponsor | Omit<Sponsor, "id">, action: string) => [{ at: `${dateBR(TODAY)} ${new Date().toTimeString().slice(0, 5)}`, user: "Ana Ribeiro", action }, ...s.history];
  const save = async () => {
    if (!edit) return;
    const e: Record<string, string> = {};
    if (!edit.company.trim()) e.company = "Preencha a empresa.";
    if (edit.cnpj && !/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(edit.cnpj)) e.cnpj = "CNPJ inválido. Use 00.000.000/0000-00.";
    if (edit.email && !/^\S+@\S+\.\S+$/.test(edit.email)) e.email = "E-mail inválido.";
    setErr(e);
    if (Object.keys(e).length) return;
    if (edit.id) await sp.update(edit.id, { ...edit, history: log(edit, "Editou o cadastro") });
    else { const { id: _i, ...r } = edit; await sp.create({ ...r, history: log(r, "Cadastrou o patrocinador") }); }
    toast(edit.id ? `${edit.company} atualizado.` : `${edit.company} cadastrado.`, { icon: "check-circle" });
    setEdit(null);
  };
  const [uploading, setUploading] = useState(false);
  const addFile = async (file: File) => {
    if (!view) return;
    const name = file.name;
    const ext = name.split(".").pop()?.toLowerCase() ?? "";
    const ok = fileKind === "Logo" ? ["svg", "png"].includes(ext) : fileKind === "Backdrop" ? ["pdf", "png"].includes(ext) : ["Manual da marca", "Contrato"].includes(fileKind) ? ext === "pdf" : true;
    if (!ok) return setFileErr(`Formato .${ext} não aceito para ${fileKind}. ${SPECS[fileKind]}`);
    if (file.size > 20 * 1024 * 1024) return setFileErr("Arquivo maior que 20 MB.");
    setFileErr("");
    setUploading(true);
    let url: string;
    try { url = await db.uploadFile(fileKind === "Logo" ? "sponsor-logos" : "sponsor-files", file, "team"); }
    catch { setUploading(false); return setFileErr("Não deu para enviar o arquivo. Tente de novo."); }
    setUploading(false);
    const size = file.size > 1048576 ? `${(file.size / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    const f: SponsorFile = { id: crypto.randomUUID(), kind: fileKind, name, size, uploadedAt: TODAY, url };
    const next = { ...view, files: [f, ...view.files], history: log(view, `Enviou ${fileKind.toLowerCase()}: ${name}`), ...(fileKind === "Logo" ? { logoUrl: url } : {}) };
    setView(next);
    sp.update(view.id, { files: next.files, history: next.history, ...(fileKind === "Logo" ? { logoUrl: url } : {}) });
    toast(`${name} anexado.`, { icon: "paperclip" });
  };

  const cols: Column<Sponsor>[] = [
    { key: "c", header: "Empresa", width: "28%", sortValue: (s) => s.company, render: (s) => <span className="picked person-cell"><Logo s={s} /><span className="person-cell__tx"><span className="ellipsis">{s.company}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{s.contactName}</span></span></span> },
    { key: "cat", header: "Cota", sortValue: (s) => catOrder(s.categoryId), render: (s) => catName(s.categoryId) },
    { key: "rep", header: "Comercial", sortValue: (s) => s.salesRep, render: (s) => s.salesRep, hideOnMobile: true },
    { key: "v", header: "Valor da cota", num: true, width: 144, sortValue: (s) => s.value, render: (s) => (s.value ? brl(s.value) : <span className="muted">Permuta</span>) },
    { key: "st", header: "Status", width: 176, sortValue: (s) => s.status, render: (s) => <StatusTag status={s.status} /> },
    { key: "pub", header: "Site", width: 112, render: (s) => <PublishedTag published={s.published} /> },
    { key: "a", header: "", width: 96, render: (s) => (
      <span className="act-cell" onClick={(e) => e.stopPropagation()}>
        <IconButton icon="pencil-simple" label={`Editar ${s.company}`} onClick={() => { setErr({}); setEdit(structuredClone(s)); }} />
        <RowMenu label={`Mais ações de ${s.company}`} items={[
          { label: "Ver patrocinador", icon: "eye", onClick: () => setView(s) },
          { label: s.published ? "Despublicar do site" : "Publicar no site", icon: s.published ? "eye-slash" : "globe", onClick: () => { sp.update(s.id, { published: !s.published, history: log(s, s.published ? "Despublicou do site" : "Publicou no site") }); toast(s.published ? "Removido do site." : "Publicado no site."); } },
          { label: "Abrir WhatsApp", icon: "whatsapp-logo", onClick: () => {}, href: waLink(s.whatsapp) },
          { label: "Excluir", icon: "trash", danger: true, onClick: () => setDel(s) },
        ]} />
      </span>) },
  ];

  const importCfg: ImportConfig = {
    entity: "patrocinadores", dupKey: "company", sampleFile: "patrocinadores-2027.xlsx",
    fields: [{ key: "company", label: "Empresa", required: true }, { key: "cnpj", label: "CNPJ" }, { key: "contactName", label: "Contato responsável" }, { key: "email", label: "E-mail" }, { key: "cota", label: "Cota", required: true }],
    sourceColumns: ["Razão social", "CNPJ", "Contato", "E-mail", "Cota"],
    autoMap: { "Razão social": "company", CNPJ: "cnpj", Contato: "contactName", "E-mail": "email", Cota: "cota" },
    sampleRows: [
      { "Razão social": "Sereno Seguros", CNPJ: "11.222.333/0001-44", Contato: "Rita Moura", "E-mail": "rita@serenoseguros.com.br", Cota: "Smart" },
      { "Razão social": "Fluxo Pay", CNPJ: "22.333.444/0001-55", Contato: "Caio Bastos", "E-mail": "caio@fluxopay.com.br", Cota: "Smart Pro" },
      { "Razão social": "Urca Capital", CNPJ: "33.444", Contato: "Leo Prates", "E-mail": "leo@urca.com.br", Cota: "Smart" },
      { "Razão social": "Mirante Wealth", CNPJ: "44.555.666/0001-77", Contato: "Bia Lins", "E-mail": "bia@mirante.com.br", Cota: "Ouro" },
    ],
    classify: (r) => {
      if (r.cnpj && !/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(r.cnpj)) return { status: "erro", message: `${r.company}: CNPJ “${r.cnpj}” incompleto.` };
      if (!cats.items.some((c) => c.name === r.cota)) return { status: "erro", message: `${r.company}: cota “${r.cota}” não existe. Cadastre a cota ou corrija a planilha.` };
      return sp.items.some((s) => s.company === r.company) ? { status: "atualizar" } : { status: "novo" };
    },
    onConfirm: async (rows) => {
      const r = await db.sponsors.upsertMany(rows.map(({ cota, ...x }) => {
        const c = cats.items.find((k) => k.name === cota)!;
        return (sp.items.some((s) => s.company === x.company) ? { ...x, categoryId: c.id } : { ...blank(c.id), ...x, value: c.price }) as Omit<Sponsor, "id">;
      }), "company");
      await sp.reload();
      return r;
    },
  };

  return (
    <>
      <PageHeader crumbs={[{ label: "Conteúdo" }, { label: "Patrocinadores" }]} title="Patrocinadores" description="Cotas comerciais, arquivos de marca e publicação no site."
        actions={tab === "lista" ? <>
          <Button icon="upload-simple" onClick={() => setImp(true)}>Importar</Button>
          <Button icon="download-simple" onClick={() => { downloadCsv("patrocinadores-2027.csv", ["Empresa", "CNPJ", "Cota", "Valor", "Status", "Comercial", "Contato", "E-mail"], rows.map((s) => [s.company, s.cnpj, catName(s.categoryId), s.value, statusLabel(s.status), s.salesRep, s.contactName, s.email])); toast("Patrocinadores exportados em CSV."); }}>Exportar</Button>
          <Button variant="primary" icon="plus" onClick={() => { setErr({}); setEdit(blank(cats.items[3]?.id ?? "")); }}>Novo patrocinador</Button>
        </> : <Button variant="primary" icon="plus" onClick={async () => { const c = await cats.create({ eventId: EVENT_ID, name: "Nova cota", order: cats.items.length + 1, price: 0, slots: 1, benefits: [] }); setCatEdit(c); }}>Nova cota</Button>} />
      <KpiPanel loading={sp.loading} items={[
        { label: "Valor fechado", value: brlShort(closed.reduce((a, s) => a + s.value, 0)), hint: `${closed.length} contratos` },
        { label: "Recebido", value: brlShort(sp.items.filter((s) => s.status === "pago").reduce((a, s) => a + s.value, 0)), hint: `${sp.items.filter((s) => s.status === "pago").length} pagos` },
        { label: "Em negociação", value: brlShort(sp.items.filter((s) => s.status === "negociacao").reduce((a, s) => a + s.value, 0)), hint: `${sp.items.filter((s) => s.status === "negociacao").length} empresas` },
        { label: "Publicados no site", value: num(sp.items.filter((s) => s.published).length), hint: `de ${sp.items.length} cadastrados` },
      ]} />
      <Tabs label="Visões" value={tab} onChange={setTab} items={[{ value: "lista", label: "Patrocinadores", count: sp.items.length }, { value: "cotas", label: "Cotas", count: cats.items.length }]} />
      {tab === "lista" ? (
        <DataTable label="Patrocinadores" rows={rows} columns={cols} loading={sp.loading} onRowClick={setView} defaultSort={{ key: "cat", dir: "asc" }} selectable
          bulk={(ids, clear) => <Button size="sm" icon="globe" onClick={() => { ids.forEach((id) => sp.update(id, { published: true })); toast(`${ids.length} publicados.`); clear(); }}>Publicar</Button>}
          toolbar={<>
            <SearchInput value={q} onChange={setQ} placeholder="Buscar empresa ou contato" />
            <Select label="Cota" hideLabel size="sm" value={cat} placeholder="Todas as cotas" options={[{ value: "", label: "Todas as cotas" }, ...cats.items.map((c) => ({ value: c.id, label: c.name }))]} onChange={setCat} />
            <Select label="Status" hideLabel size="sm" value={st} placeholder="Todos os status" options={[{ value: "", label: "Todos os status" }, ...STATUS]} onChange={setSt} />
          </>} />
      ) : (
        <DataTable label="Cotas" rows={[...cats.items].sort((a, b) => a.order - b.order)} loading={cats.loading} pageSize={12} onRowClick={setCatEdit} columns={[
          { key: "n", header: "Cota", render: (c) => c.name },
          { key: "p", header: "Valor", num: true, width: 150, render: (c) => (c.price ? brl(c.price) : <span className="muted">Permuta</span>) },
          { key: "o", header: "Ocupação", width: "30%", render: (c) => { const used = sp.items.filter((s) => s.categoryId === c.id && s.status !== "prospeccao").length; return <span className="cellbar"><Progress value={(used / c.slots) * 100} tone={used >= c.slots ? "success" : "primary"} label={`${c.name}: ${used} de ${c.slots}`} /><span className="nowrap ds-text-backoffice-body-sm">{used}/{c.slots}</span></span>; } },
          { key: "b", header: "Contrapartidas", render: (c) => <span className="muted ellipsis">{c.benefits.join(" · ")}</span>, hideOnMobile: true },
          { key: "a", header: "", width: 64, render: (c) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><IconButton icon="pencil-simple" label={`Editar ${c.name}`} onClick={() => setCatEdit(c)} /></span> },
        ]} />
      )}

      <Drawer open={!!view} onClose={() => { setView(null); setFileErr(""); }} title={view?.company ?? ""} subtitle={view ? `${catName(view.categoryId)} · ${view.value ? brl(view.value) : "Permuta"}` : ""} wide
        footer={view && <><Button variant="secondary" className="grow" href={view.website} icon="arrow-square-out">Site da empresa</Button><Button variant="primary" icon="pencil-simple" onClick={() => { setEdit(structuredClone(view)); setView(null); }}>Editar</Button></>}>
        {view && <>
          <div className="panel" style={{ display: "flex", justifyContent: "center", padding: "var(--space-600)" }}><div style={{ width: 260, height: 64 }}>{view.logoUrl ? <img src={view.logoUrl} alt={`Logo ${view.company}`} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <SponsorLogo name={view.company} style={view.logoStyle} color="var(--color-neutral-text)" />}</div></div>
          <div className="row-g"><StatusTag status={view.status} /><PublishedTag published={view.published} />{!view.logoUrl && <span className="muted ds-text-backoffice-body-sm">Logotipo ilustrativo até o logo ser enviado (Arquivos › Logo)</span>}</div>
          <DescList cols={2} items={[
            { label: "CNPJ", value: <span className="code nowrap">{view.cnpj}</span> }, { label: "Comercial responsável", value: view.salesRep },
            { label: "Contato", value: view.contactName }, { label: "E-mail", value: view.email },
            { label: "WhatsApp", value: <a className="link" href={waLink(view.whatsapp)} target="_blank" rel="noreferrer">{view.whatsapp}<Icon name="arrow-up-right" /></a> }, { label: "Observações", value: view.notes },
          ]} />
          <section className="stack" style={{ gap: "var(--space-300)" }}>
            <h3 className="ds-text-backoffice-heading-sm">Arquivos</h3>
            <div className="fgrid fgrid--2">
              <Select label="Tipo de arquivo" value={fileKind} onChange={(v) => { setFileKind(v); setFileErr(""); }} options={FILE_KINDS.map((k) => ({ value: k, label: k }))} help={SPECS[fileKind]} />
              <UploadField label={uploading ? "Enviando…" : "Enviar"} onPick={addFile} help="Validamos formato e tamanho no envio." />
            </div>
            {fileErr && <Alert tone="critical" title="Arquivo recusado">{fileErr}</Alert>}
            {view.files.length ? (
              <div className="files">{view.files.map((f) => (
                <div className="file" key={f.id}><Icon name={f.kind === "Logo" ? "image" : "file-text"} /><span className="file__tx">{f.url ? <button type="button" className="link ellipsis" style={{ textAlign: "left" }} onClick={async () => window.open(await db.fileUrl(f.url!), "_blank", "noopener")}>{f.name}</button> : <span className="ellipsis">{f.name}</span>}<span className="ds-text-backoffice-body-sm muted">{f.kind} · {f.size} · {dateBR(f.uploadedAt)}</span></span>
                  <IconButton icon="trash" label={`Remover ${f.name}`} onClick={() => { const n = { ...view, files: view.files.filter((x) => x.id !== f.id) }; setView(n); sp.update(view.id, { files: n.files }); }} /></div>))}</div>
            ) : <p className="muted ds-text-backoffice-body-sm">Nenhum arquivo enviado. Peça o logo e o manual da marca.</p>}
          </section>
          <section className="stack" style={{ gap: "var(--space-300)" }}>
            <h3 className="ds-text-backoffice-heading-sm">Histórico de alterações</h3>
            <div className="timeline">{view.history.map((h, i) => (
              <div className="tl" key={i}><span className="tl__ic"><Icon name="clock-counter-clockwise" /></span><span className="tl__tx"><span>{h.action}</span><span className="ds-text-backoffice-body-sm muted">{h.user} · {h.at}</span></span></div>))}</div>
          </section>
        </>}
      </Drawer>

      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar patrocinador" : "Novo patrocinador"} wide
        footer={<><Button variant="tertiary" onClick={() => setEdit(null)}>Cancelar</Button><Button variant="primary" onClick={save}>{edit?.id ? "Salvar alterações" : "Cadastrar patrocinador"}</Button></>}>
        {edit && <>
          <FormSection title="Empresa">
            <div className="fgrid">
              <TextField className="s2" label="Empresa" value={edit.company} onChange={(v) => setEdit({ ...edit, company: v })} error={err.company} />
              <TextField label="CNPJ" optional value={edit.cnpj} onChange={(v) => setEdit({ ...edit, cnpj: v })} error={err.cnpj} placeholder="00.000.000/0000-00" />
              <TextField label="Site" optional value={edit.website} onChange={(v) => setEdit({ ...edit, website: v })} placeholder="https://" />
              <TextArea className="s3" label="Descrição" optional value={edit.description} onChange={(v) => setEdit({ ...edit, description: v })} max={400} help="Aparece no site ao clicar no logo." />
            </div>
          </FormSection>
          <FormSection title="Contato">
            <div className="fgrid">
              <TextField label="Contato responsável" optional value={edit.contactName} onChange={(v) => setEdit({ ...edit, contactName: v })} />
              <TextField label="E-mail" optional value={edit.email} onChange={(v) => setEdit({ ...edit, email: v })} error={err.email} />
              <TextField label="WhatsApp" optional value={edit.whatsapp} onChange={(v) => setEdit({ ...edit, whatsapp: v })} />
              <Select label="Intermediador/comercial" value={edit.salesRep} onChange={(v) => setEdit({ ...edit, salesRep: v })} options={TEAM.map((t) => ({ value: t, label: t }))} />
            </div>
          </FormSection>
          <FormSection title="Cota e status">
            <div className="fgrid">
              <Select label="Categoria da cota" value={edit.categoryId} onChange={(v) => setEdit({ ...edit, categoryId: v, value: cats.items.find((c) => c.id === v)?.price ?? edit.value })} options={cats.items.map((c) => ({ value: c.id, label: c.name, hint: c.price ? brl(c.price) : "Permuta" }))} />
              <TextField label="Valor da cota" prefix="R$" value={edit.value.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} onChange={(v) => setEdit({ ...edit, value: Number(v.replace(/\./g, "").replace(",", ".")) || 0 })} inputMode="numeric" help="Preenchido pela cota; ajuste se houver desconto." />
              <Select label="Status" value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })} options={STATUS} />
            </div>
            <Toggle checked={edit.published} onChange={(v) => setEdit({ ...edit, published: v })} label="Publicar no site" description="O logo entra na página Patrocinadores, no bloco da cota." />
            <TextArea label="Observações" optional value={edit.notes} onChange={(v) => setEdit({ ...edit, notes: v })} max={500} />
          </FormSection>
        </>}
      </Drawer>

      <Modal open={!!catEdit} onClose={() => setCatEdit(null)} title="Editar cota"
        footer={<><Button variant="tertiary" onClick={() => setCatEdit(null)}>Cancelar</Button><Button variant="primary" onClick={async () => { if (catEdit) { await cats.update(catEdit.id, catEdit); toast("Cota salva."); setCatEdit(null); } }}>Salvar cota</Button></>}>
        {catEdit && <>
          <TextField label="Nome" value={catEdit.name} onChange={(v) => setCatEdit({ ...catEdit, name: v })} />
          <div className="fgrid fgrid--2">
            <TextField label="Valor" prefix="R$" value={String(catEdit.price)} onChange={(v) => setCatEdit({ ...catEdit, price: Number(v) || 0 })} inputMode="numeric" />
            <TextField label="Quantidade de cotas" value={String(catEdit.slots)} onChange={(v) => setCatEdit({ ...catEdit, slots: Number(v) || 0 })} inputMode="numeric" />
          </div>
          <TextArea label="Contrapartidas" optional value={catEdit.benefits.join("\n")} onChange={(v) => setCatEdit({ ...catEdit, benefits: v.split("\n") })} max={600} help="Uma por linha. Aparecem na página Seja patrocinador." />
        </>}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Excluir patrocinador?" text={<>{del?.company}, os arquivos e o histórico serão excluídos. Essa ação não pode ser desfeita.</>} onConfirm={() => { if (del) { sp.remove(del.id); toast(`${del.company} excluído.`); } }} />
      <ImportWizard open={imp} onClose={() => setImp(false)} config={importCfg} />
      <p className="ds-text-backoffice-body-sm muted row-g"><Icon name="info" size={16} />Valor total das cotas cadastradas: {brl(sp.items.reduce((a, s) => a + s.value, 0))}.</p>
    </>
  );
}
