"use client";
import { adminUrl } from "@/lib/urls";
import { useMemo, useState } from "react";
import { db, IS_MOCK } from "@/lib/data";
import type { AssetKind, Coupon, Speaker, SpeakerAsset, SpeakerCategory, SpeakerStatus } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID, useAdmin } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText, type Column } from "@/components/ds/DataTable";
import { Alert, Button, DescList, Empty, IconButton, KpiPanel, PageHeader, Panel, Progress, Segmented, Tabs, Tag, Toggle } from "@/components/ds/primitives";
import { ConfirmDialog, Drawer, Modal, RowMenu, useToast } from "@/components/ds/overlays";
import { FormSection, Select, TextArea, TextField, UploadField } from "@/components/ds/fields";
import { PublishedTag, StatusTag, statusLabel } from "@/components/admin/status";
import { ImportWizard, type ImportConfig } from "@/components/admin/ImportWizard";
import { Kanban } from "@/components/admin/Kanban";
import { ASSET_KINDS, AssetPreview, AssetSlot, assetOf, assetsPending, assetsReady, downloadAsset } from "@/components/admin/SpeakerAssets";
import { CouponCard, copyText, couponError, publicUrl } from "@/components/admin/SpeakerCoupons";
import { SpeakerEmails } from "@/components/admin/SpeakerEmails";
import { pendingEmails } from "@/lib/speaker-email";
import { Portrait } from "@/components/art";
import { Icon } from "@/components/ds/Icon";
import { maskCpf, num, waLink } from "@/lib/format";
import { checkPhoto, formatCpf, onlyDigits, formatPhone, isCpf, isEmail, isPhone, SPEAKER_LIMITS as L } from "@/lib/validation";
import { downloadCsv } from "@/lib/csv";

/** Funil de curadoria (PRD 7.2). A ordem é a das colunas do Kanban. */
const FLOW: SpeakerStatus[] = ["pre-cadastro", "em-analise", "convidado", "em-negociacao", "confirmado", "recusou"];
const STATUS_OPTS = FLOW.map((v) => ({ value: v, label: statusLabel(v) }));
const CATEGORIES: SpeakerCategory[] = ["Top Speaker", "Palestrante", "Mediador"];
const CAT_TONE: Record<SpeakerCategory, "primary" | "info" | "neutral"> = { "Top Speaker": "primary", Palestrante: "neutral", Mediador: "info" };
const SOURCE_LABEL: Record<Speaker["source"], string> = { site: "Formulário público", manual: "Cadastro manual", importacao: "Importação" };

const blank = (): Omit<Speaker, "id"> => ({
  eventId: EVENT_ID, fullName: "", name: "", role: "", company: "", bio: "", photoSeed: Math.floor(Math.random() * 30), email: "", cpf: "", whatsapp: "",
  category: "Palestrante", source: "manual", internalNotes: "", status: "convidado", published: false, featured: false, coupons: {},
  assets: ASSET_KINDS.map(({ kind }) => ({ kind, status: "pendente" as const, mode: "auto" as const })),
});
const Thumb = ({ s, lg }: { s: Pick<Speaker, "photoSeed" | "photoUrl" | "name">; lg?: boolean }) => (
  <span className={lg ? "thumb thumb--lg" : "thumb"}>{s.photoUrl ? <img src={s.photoUrl} alt="" /> : <Portrait seed={s.photoSeed} />}</span>
);
const CatTag = ({ c }: { c: SpeakerCategory }) => <Tag tone={CAT_TONE[c]} icon={c === "Top Speaker" ? "star" : c === "Mediador" ? "microphone-stage" : null}>{c}</Tag>;

/** Aviso de e-mail ainda não enviado, na lista e no Kanban. */
const PendingMail = ({ s }: { s: Speaker }) => <>{pendingEmails(s).map((k) => <Tag key={k} tone="caution" icon="envelope-simple">Enviar {k === "kit" ? "kit" : "cupons"}</Tag>)}</>;

type Tab = "cadastros" | "kanban" | "artes";

export default function SpeakersPage() {
  const { can, user } = useAdmin();
  const toast = useToast();
  const { items, loading, create, update, remove, reload } = useCollection(db.speakers, { eventId: EVENT_ID });
  const talks = useCollection(db.talks, { eventId: EVENT_ID });
  const [tab, setTab] = useState<Tab>("cadastros");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("");
  const [cat, setCat] = useState<string>("");
  const [source, setSource] = useState<string>("");
  const [pub, setPub] = useState<string>("");
  const [artFilter, setArtFilter] = useState<"faltando" | "todos">("todos");
  const [editing, setEditing] = useState<(Omit<Speaker, "id"> & { id?: string }) | null>(null);
  const [viewing, setViewing] = useState<Speaker | null>(null);
  const [deleting, setDeleting] = useState<Speaker | null>(null);
  const [artView, setArtView] = useState<{ s: Speaker; a: SpeakerAsset } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showCpf, setShowCpf] = useState(false);

  const filtered = useMemo(() => items.filter((s) =>
    matchText(q, s.name, s.fullName, s.company, s.role, s.email) && (!cat || s.category === cat) && (!source || s.source === source)),
  [items, q, cat, source]);
  const rows = useMemo(() => filtered.filter((s) => (!status || s.status === status) && (!pub || String(s.published) === pub)), [filtered, status, pub]);
  const newSubs = items.filter((s) => s.status === "pre-cadastro");
  // CPF usado por mais de um palestrante (o formulário público aceita e sinaliza aqui)
  const cpfDupOf = useMemo(() => {
    const by = new Map<string, Speaker[]>();
    items.forEach((s) => { const d = onlyDigits(s.cpf); if (d.length === 11) by.set(d, [...(by.get(d) ?? []), s]); });
    const out = new Map<string, Speaker[]>();
    by.forEach((list) => { if (list.length > 1) list.forEach((s) => out.set(s.id, list.filter((x) => x.id !== s.id))); });
    return out;
  }, [items]);
  const cpfDups = items.filter((s) => cpfDupOf.has(s.id));
  const artRows = filtered.filter((s) => artFilter === "todos" ? s.status !== "recusou" : s.status === "confirmado" && assetsReady(s) < 3);
  const artTotal = items.filter((s) => s.status === "confirmado").length * 3;
  const artDone = items.filter((s) => s.status === "confirmado").reduce((a, s) => a + assetsReady(s), 0);
  const canEdit = can("palestrantes", "editar");

  const syncView = (id: string, patch: Partial<Speaker>) => setViewing((v) => (v && v.id === id ? { ...v, ...patch } : v));
  const setStatusOf = (id: string, st: SpeakerStatus) => {
    const s = items.find((x) => x.id === id);
    if (!s || s.status === st) return;
    const prev = s.status;
    const auto = st === "confirmado" ? autoGen(s) : null;
    update(id, { status: st, ...(auto ? { assets: auto } : {}) });
    syncView(id, { status: st, ...(auto ? { assets: auto } : {}) });
    toast(`${s.name}: ${statusLabel(st)}.${auto ? " Artes geradas e publicadas no link público." : ""}${st === "confirmado" && !s.emails?.kit ? " Falta enviar o kit: abra o cadastro." : ""}`, { icon: st === "confirmado" ? "check-circle" : "arrows-clockwise", action: { label: "Desfazer", onClick: () => { update(id, { status: prev }); syncView(id, { status: prev }); } } });
  };
  /** Gera as peças pendentes a partir da foto (modo automático), já aprovadas: vão direto para o link público. Retorna null se não havia nada a gerar. */
  const autoGen = (s: Pick<Speaker, "assets">, all = false) => {
    if (!all && !s.assets.some((a) => a.status === "pendente")) return null;
    const at = new Date().toISOString().slice(0, 16).replace("T", " ");
    return ASSET_KINDS.map(({ kind }) => {
      const a = s.assets.find((x) => x.kind === kind) ?? { kind, status: "pendente" as const, mode: "auto" as const };
      return a.mode === "auto" && (all || a.status === "pendente") ? { ...a, status: "aprovada" as const, by: "Sistema", at } : a;
    });
  };
  const setAsset = (s: Speaker, kind: AssetKind, patch: Partial<SpeakerAsset>, msg: string) => {
    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const assets = ASSET_KINDS.map(({ kind: k }) => {
      const a = assetOf(s, k);
      return k === kind ? { ...a, ...patch, by: patch.mode === "upload" ? user?.name ?? "Equipe" : patch.status === "aprovada" ? user?.name ?? "Equipe" : "Sistema", at: stamp } : a;
    });
    update(s.id, { assets });
    syncView(s.id, { assets });
    toast(msg, { icon: "image" });
  };
  const genAll = (list: Speaker[]) => {
    let n = 0;
    list.forEach((s) => { const a = autoGen(s); if (a) { n += s.assets.filter((x) => x.status === "pendente").length || 3; update(s.id, { assets: a }); syncView(s.id, { assets: a }); } });
    toast(n ? `${n} artes geradas a partir das fotos e publicadas nos links públicos.` : "Nenhuma arte pendente para gerar.", { icon: "sparkle" });
  };
  const approveAll = (list: Speaker[]) => {
    let n = 0;
    list.forEach((s) => {
      if (!s.assets.some((a) => a.status === "gerada")) return;
      const assets = s.assets.map((a) => (a.status === "gerada" ? (n++, { ...a, status: "aprovada" as const, by: user?.name ?? "Equipe" }) : a));
      update(s.id, { assets }); syncView(s.id, { assets });
    });
    toast(n ? `${n} artes aprovadas: já estão nos links públicos.` : "Nenhuma arte aguardando revisão.", { icon: "check-circle" });
  };
  /** Cupom alterado no "Ver cadastro": grava na hora e explica o próximo passo. */
  const saveCoupon = (s: Speaker, kind: "free" | "friends", c: Coupon) => {
    const prev = s.coupons[kind];
    const coupons = { ...s.coupons, [kind]: c };
    update(s.id, { coupons }); syncView(s.id, { coupons });
    const msg = !prev ? `Cupom ${c.code} gerado. Agora crie na Sympla e marque “Já criei na Sympla”.`
      : c.status === "ativo" && prev.status !== "ativo" ? `Cupom ${c.code} ativo.${kind === "friends" ? " Já aparece no link público do palestrante." : ""}`
      : prev.status === "ativo" && c.status !== "ativo" ? `Cupom ${c.code} voltou para “Falta criar na Sympla”.`
      : `Cupom ${c.code} atualizado.`;
    toast(msg, { icon: "ticket" });
  };
  const copyLink = (s: Speaker) => { copyText(publicUrl(s)); toast(`Link público de ${s.name} copiado.`, { icon: "link" }); };
  const firstTalk = (id: string) => talksOf(id)[0]?.title;

  const save = async () => {
    if (!editing) return;
    const e: Record<string, string> = {};
    if (!editing.fullName.trim()) e.fullName = "Preencha o nome completo.";
    if (!editing.name.trim()) e.name = "Preencha o nome para exibição.";
    if (!editing.role.trim()) e.role = "Preencha o cargo ou função.";
    if (!editing.company.trim()) e.company = "Preencha a empresa.";
    if (!isEmail(editing.email)) e.email = "E-mail inválido. Use nome@empresa.com.";
    if (editing.cpf && !isCpf(editing.cpf)) e.cpf = "CPF inválido. Confira os dígitos.";
    if (editing.whatsapp && !isPhone(editing.whatsapp)) e.whatsapp = "Telefone inválido. Use DDD + número.";
    const cf = couponError(editing.coupons.free), cfr = couponError(editing.coupons.friends);
    if (cf) e.couponFree = `Cortesia: ${cf}`;
    if (cfr) e.couponFriends = `Cupom para os amigos: ${cfr}`;
    if (editing.coupons.free && editing.coupons.friends && editing.coupons.free.code === editing.coupons.friends.code) e.couponFriends = "Os dois cupons precisam de códigos diferentes.";
    setErrors(e);
    if (Object.keys(e).length) return;
    // Foto nova ou palestrante confirmado: o sistema gera as artes automaticamente
    const prev = editing.id ? items.find((x) => x.id === editing.id) : undefined;
    const photoChanged = !!editing.photoUrl && editing.photoUrl !== prev?.photoUrl;
    const gen = photoChanged ? autoGen(editing, true) : editing.status === "confirmado" ? autoGen(editing) : null;
    if (gen) editing.assets = gen;
    if (gen) toast(photoChanged ? "Foto nova: artes do feed, stories e site geradas de novo e publicadas." : "Artes geradas automaticamente a partir da foto.", { icon: "sparkle" });
    if (editing.id) {
      await update(editing.id, editing);
      toast(`Palestrante ${editing.name} atualizado.`, { icon: "check-circle" });
    } else {
      const { id: _omit, ...rest } = editing;
      await create(rest);
      toast(`Palestrante ${editing.name} cadastrado.`, { icon: "check-circle" });
    }
    setEditing(null);
  };
  const togglePublish = (s: Speaker) => {
    update(s.id, { published: !s.published });
    syncView(s.id, { published: !s.published });
    toast(s.published ? `${s.name} saiu do site.` : `${s.name} publicado no site.`, { action: { label: "Desfazer", onClick: () => update(s.id, { published: s.published }) } });
  };
  const exportCsv = (list: Speaker[]) => {
    downloadCsv("palestrantes-smartsummit-2027.csv", ["Nome completo", "Nome no site", "Cargo", "Empresa", "Categoria", "Palestras", "E-mail", "Telefone", "Status", "Origem", "Publicado", "Artes aprovadas", "Cupom cortesia", "Cupom amigos", "Link público"],
      list.map((s) => [s.fullName, s.name, s.role, s.company, s.category, talksOf(s.id).length, s.email, s.whatsapp, statusLabel(s.status), SOURCE_LABEL[s.source], s.published ? "Sim" : "Não", `${assetsReady(s)}/3`, s.coupons.free?.code ?? "", s.coupons.friends?.code ?? "", publicUrl(s)]));
    toast(`${list.length} palestrantes exportados em CSV.`, { icon: "download-simple" });
  };
  const talksOf = (id: string) => talks.items.filter((t) => t.speakers.some((x) => x.speakerId === id));
  const openEdit = (s: Speaker | Omit<Speaker, "id">) => { setErrors({}); setEditing(structuredClone(s)); };

  const cols: Column<Speaker>[] = [
    { key: "name", header: "Palestrante", sortValue: (s) => s.name, render: (s) => (
      <span className="picked person-cell"><Thumb s={s} /><span className="person-cell__tx"><span className="ellipsis">{s.name}{s.featured && <Icon name="star" size={16} label="Destaque na home" style={{ marginLeft: 4, verticalAlign: "-2px", color: "var(--color-caution-icon)" }} />}</span>{cpfDupOf.has(s.id) && <span title={`Mesmo CPF de ${cpfDupOf.get(s.id)!.map((x) => x.name).join(", ")}`}><Tag tone="caution">CPF duplicado</Tag></span>}<span className="ds-text-backoffice-body-sm muted ellipsis">{s.role} · {s.company}</span></span></span>
    ) },
    { key: "cat", header: "Categoria", width: 144, sortValue: (s) => s.category, render: (s) => <CatTag c={s.category} />, hideOnMobile: true },
    { key: "talks", header: "Palestras", width: 96, num: true, sortValue: (s) => talksOf(s.id).length, hideOnMobile: true, render: (s) => talksOf(s.id).length || <span className="muted">—</span> },
    { key: "src", header: "Origem", width: 120, sortValue: (s) => s.submittedAt ?? "", hideOnMobile: true, render: (s) => s.source === "site"
      ? <span className="row-g nowrap" style={{ gap: "var(--space-100)", flexWrap: "nowrap", color: "var(--color-info-text)" }} title={`Enviado pelo formulário público em ${s.submittedAt ?? ""}`}><Icon name="globe" size={16} />Form. · {s.submittedAt?.slice(8, 10)}/{s.submittedAt?.slice(5, 7)}</span>
      : <span className="ds-text-backoffice-body-sm muted nowrap">{s.source === "manual" ? "Manual" : "Importação"}</span> },
    { key: "status", header: "Status", width: 168, sortValue: (s) => FLOW.indexOf(s.status), render: (s) => <span className="row-g" style={{ gap: "var(--space-100)" }}><StatusTag status={s.status} /><PendingMail s={s} /></span> },
    { key: "arts", header: "Artes", width: 64, num: true, sortValue: (s) => assetsReady(s), hideOnMobile: true, render: (s) => <span className={assetsReady(s) === 3 ? "" : "muted"}>{assetsReady(s)}/3</span> },
    { key: "pub", header: "Site", width: 104, sortValue: (s) => Number(s.published), render: (s) => <PublishedTag published={s.published} />, hideOnMobile: true },
    { key: "act", header: "", width: 120, render: (s) => (
      <span className="act-cell" onClick={(e) => e.stopPropagation()}>
        <a className="ib" href={waLink(s.whatsapp, `Olá, ${s.name.split(" ")[0]}! Aqui é da equipe do SmartSummit 2027.`)} target="_blank" rel="noreferrer" aria-label={`Abrir WhatsApp de ${s.name}`} title="Abrir WhatsApp"><Icon name="whatsapp-logo" /></a>
        <IconButton icon="pencil-simple" label={`Editar ${s.name}`} onClick={() => openEdit(s)} />
        <RowMenu label={`Mais ações de ${s.name}`} items={[
          { label: "Ver cadastro", icon: "eye", onClick: () => setViewing(s) },
          { label: "Abrir link público", icon: "arrow-square-out", onClick: () => window.open(publicUrl(s), "_blank", "noopener") },
          { label: "Copiar link público", icon: "link", onClick: () => copyLink(s) },
          ...(s.status === "pre-cadastro" ? [{ label: "Iniciar análise", icon: "eye" as const, onClick: () => setStatusOf(s.id, "em-analise") }] : []),
          { label: s.published ? "Despublicar do site" : "Publicar no site", icon: s.published ? "eye-slash" : "globe", onClick: () => togglePublish(s), disabled: !can("palestrantes", "publicar") },
          { label: "Excluir", icon: "trash", danger: true, onClick: () => setDeleting(s), disabled: !can("palestrantes", "excluir") },
        ]} />
      </span>
    ) },
  ];

  const setE = <K extends keyof Speaker>(k: K, v: Speaker[K]) => setEditing((p) => (p ? { ...p, [k]: v } : p));

  const importCfg: ImportConfig = {
    entity: "palestrantes", dupKey: "email", sampleFile: "palestrantes-curadoria-dez.xlsx",
    fields: [{ key: "name", label: "Nome", required: true }, { key: "role", label: "Cargo/Função", required: true }, { key: "company", label: "Empresa", required: true }, { key: "email", label: "E-mail", required: true }, { key: "whatsapp", label: "Telefone" }],
    sourceColumns: ["Nome completo", "Cargo", "Empresa", "Email", "Celular"],
    autoMap: { "Nome completo": "name", Cargo: "role", Empresa: "company", Email: "email", Celular: "whatsapp" },
    sampleRows: [
      { "Nome completo": "Lívia Barreto", Cargo: "Head de Produto", Empresa: "Bossa Bank", Email: "livia.barreto@exemplo.com", Celular: "(21) 98811-2233" },
      { "Nome completo": "Helena Vasconcelos", Cargo: "Economista-chefe", Empresa: "Banco Atlântico", Email: "helena.vasconcelos@exemplo.com", Celular: "(21) 97700-1100" },
      { "Nome completo": "Jorge Amaral", Cargo: "Fundador", Empresa: "Corcovado Tech", Email: "jorge.amaral@exemplo", Celular: "" },
      { "Nome completo": "Lívia Barreto", Cargo: "Head de Produto", Empresa: "Bossa Bank", Email: "livia.barreto@exemplo.com", Celular: "(21) 98811-2233" },
      { "Nome completo": "Nina Albuquerque", Cargo: "Diretora", Empresa: "Leme Previdência", Email: "nina.a@exemplo.com", Celular: "(21) 96655-4433" },
    ],
    classify: (r) => {
      if (!/^\S+@\S+\.\S+$/.test(r.email ?? "")) return { status: "erro", message: `${r.name}: e-mail “${r.email}” inválido.` };
      if (items.some((s) => s.email === r.email)) return { status: "atualizar" };
      return { status: "novo" };
    },
    onConfirm: async (rows) => {
      const r = await db.speakers.upsertMany(rows.map((x) => (items.some((s) => s.email === x.email) ? x : { ...blank(), fullName: x.name, source: "importacao", ...x }) as Omit<Speaker, "id">), "email");
      await reload();
      return r;
    },
  };

  const filters = <>
    <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome, empresa ou e-mail" />
    <Select label="Categoria" hideLabel size="sm" value={cat} placeholder="Todas as categorias" options={[{ value: "", label: "Todas as categorias" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} onChange={setCat} />
    <Select label="Origem" hideLabel size="sm" value={source} placeholder="Todas as origens" options={[{ value: "", label: "Todas as origens" }, ...Object.entries(SOURCE_LABEL).map(([v, l]) => ({ value: v, label: l }))]} onChange={setSource} />
  </>;

  return (
    <>
      <PageHeader crumbs={[{ label: "Conteúdo" }, { label: "Palestrantes" }]} title="Palestrantes"
        description="Cadastros do site, curadoria, artes de marketing e publicação da edição 2027."
        actions={<>
          <a className="btn btn--tertiary ds-text-backoffice-label-md" href={adminUrl("/seja-palestrante")} target="_blank" rel="noreferrer"><Icon name="link" />Formulário público</a>
          {can("palestrantes", "importar") && <Button className="hide-sm" icon="upload-simple" onClick={() => setImportOpen(true)}>Importar</Button>}
          <Button className="hide-sm" icon="download-simple" onClick={() => exportCsv(rows)}>Exportar</Button>
          {can("palestrantes", "criar") && <Button variant="primary" icon="plus" onClick={() => openEdit(blank())}>Novo palestrante</Button>}
        </>} />

      {newSubs.length > 0 && (
        <Alert tone="info" title={`${newSubs.length} ${newSubs.length === 1 ? "cadastro novo chegou" : "cadastros novos chegaram"} pelo formulário público`}
          action={<Button size="sm" onClick={() => { setTab("cadastros"); setStatus("pre-cadastro"); }}>Ver cadastros</Button>}>
          {newSubs.slice(0, 3).map((s) => s.name).join(", ")}{newSubs.length > 3 ? ` e mais ${newSubs.length - 3}` : ""} aguardam conferência do time.
        </Alert>
      )}

      {cpfDups.length > 0 && (
        <Alert tone="warning" title={`${cpfDups.length} palestrantes com CPF repetido`}>
          {cpfDups.slice(0, 4).map((s) => s.name).join(", ")}{cpfDups.length > 4 ? ` e mais ${cpfDups.length - 4}` : ""} têm o mesmo CPF de outro cadastro. Confira se é a mesma pessoa e exclua o cadastro que sobrar.
        </Alert>
      )}

      <KpiPanel loading={loading} items={[
        { label: "Cadastros a conferir", value: num(newSubs.length + items.filter((s) => s.status === "em-analise").length), hint: `${newSubs.length} novos · ${items.filter((s) => s.status === "em-analise").length} em análise` },
        { label: "Confirmados", value: num(items.filter((s) => s.status === "confirmado").length), hint: `${items.filter((s) => s.category === "Top Speaker" && s.status === "confirmado").length} Top Speakers` },
        { label: "Publicados no site", value: num(items.filter((s) => s.published).length) },
        { label: "Artes aprovadas", value: `${num(artDone)} de ${num(artTotal)}`, hint: "feed, stories e site dos confirmados" },
      ]} />

      <Tabs label="Visões de palestrantes" value={tab} onChange={setTab} items={[
        { value: "cadastros", label: "Cadastros", count: items.length },
        { value: "kanban", label: "Kanban" },
        { value: "artes", label: "Artes de marketing", count: items.filter((s) => s.status === "confirmado" && assetsReady(s) < 3).length },
      ]} />

      {tab === "cadastros" && (
        <DataTable label="Palestrantes" rows={rows} columns={cols} loading={loading} selectable onRowClick={setViewing}
          defaultSort={{ key: "status", dir: "asc" }}
          toolbar={<>
            {filters}
            <Select label="Status" hideLabel size="sm" value={status} placeholder="Todos os status" options={[{ value: "", label: "Todos os status" }, ...STATUS_OPTS]} onChange={setStatus} />
            <Select label="Publicação" hideLabel size="sm" value={pub} placeholder="Site: todos" options={[{ value: "", label: "Site: todos" }, { value: "true", label: "Publicados" }, { value: "false", label: "Ocultos" }]} onChange={setPub} />
          </>}
          bulk={(ids, clear) => <>
            <Select label="Mudar status" hideLabel size="sm" value="" placeholder="Mudar status" options={STATUS_OPTS} onChange={(v) => { ids.forEach((id) => update(id, { status: v })); toast(`${ids.length} palestrantes: ${statusLabel(v)}.`); clear(); }} />
            <Button size="sm" icon="globe" onClick={() => { ids.forEach((id) => update(id, { published: true })); toast(`${ids.length} publicados no site.`); clear(); }}>Publicar</Button>
            <Button size="sm" icon="eye-slash" onClick={() => { ids.forEach((id) => update(id, { published: false })); toast(`${ids.length} ocultados do site.`); clear(); }}>Ocultar</Button>
            <Button className="hide-sm" size="sm" icon="download-simple" onClick={() => exportCsv(items.filter((s) => ids.includes(s.id)))}>Exportar</Button>
          </>}
          empty={q || status || pub || cat || source ? { title: "Nenhum palestrante para os filtros", text: "Revise a busca ou limpe os filtros.", action: <Button onClick={() => { setQ(""); setStatus(""); setPub(""); setCat(""); setSource(""); }}>Limpar filtros</Button> } : { title: "Nenhum palestrante ainda", text: "Cadastre o primeiro, importe uma planilha ou divulgue o formulário “Seja palestrante”.", action: <Button variant="primary" icon="plus" onClick={() => openEdit(blank())}>Novo palestrante</Button> }} />
      )}

      {tab === "kanban" && (
        <>
          <div className="row-g">{filters}</div>
          <Kanban cols={FLOW.map((f) => ({ id: f, label: statusLabel(f), icon: f === "confirmado" ? "check-circle" : f === "recusou" ? "x-circle" : f === "pre-cadastro" ? "user-plus" : undefined }))}
            items={filtered} colOf={(s) => s.status} onMove={(id, col) => setStatusOf(id, col as SpeakerStatus)} onOpen={setViewing}
            label={(s) => `${s.name}, ${s.company}, ${s.category}`}
            sum={(list) => { const n = list.filter((s) => s.category === "Top Speaker").length; return n ? `${n} ${n === 1 ? "Top Speaker" : "Top Speakers"}` : "\u00a0"; }}
            card={(s) => <>
              <div className="kcard__top">
                <span className="person-cell"><Thumb s={s} /><span className="person-cell__tx"><span className="ds-text-backoffice-label-md ellipsis">{s.name}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{s.role} · {s.company}</span></span></span>
              </div>
              <div className="kcard__meta ds-text-backoffice-body-sm">
                <CatTag c={s.category} />
                <PendingMail s={s} />
                {talksOf(s.id).length > 0 && <span className="row-g" style={{ gap: "var(--space-100)" }}><Icon name="presentation" />{talksOf(s.id).length} {talksOf(s.id).length === 1 ? "palestra" : "palestras"}</span>}
              </div>
              <div className="kcard__foot ds-text-backoffice-body-sm">
                <span className="muted">{s.source === "site" ? `Formulário · ${s.submittedAt?.slice(8, 10)}/${s.submittedAt?.slice(5, 7)}` : SOURCE_LABEL[s.source]}</span>
                <span className="row-g muted" style={{ gap: "var(--space-100)" }} title="Artes aprovadas"><Icon name="image" />{assetsReady(s)}/3</span>
              </div>
            </>} />
        </>
      )}

      {tab === "artes" && (
        <Panel label="Artes de marketing" title="Central de artes" description="O sistema gera o feed, os stories e a arte do site a partir da foto, assim que o palestrante é confirmado ou troca a foto, e elas já vão direto para o link público. O marketing pode baixar, gerar de novo ou substituir por um arquivo próprio."
          actions={<div className="stack" style={{ minWidth: 240, gap: "var(--space-100)" }}><span className="ds-text-backoffice-label-md">{artDone} de {artTotal} peças prontas</span><Progress value={artTotal ? (artDone / artTotal) * 100 : 0} label="Artes prontas dos palestrantes confirmados" tone="success" /><span className="ds-text-backoffice-body-sm muted">dos palestrantes confirmados</span></div>}>
          <div className="row-g arts__tools">
            {filters}
            <Segmented label="Mostrar" fit value={artFilter} onChange={setArtFilter} items={[{ value: "faltando", label: "Sem arte" }, { value: "todos", label: "Todos" }]} />
            {canEdit && <span className="row-g arts__bulk">
              <Button icon="sparkle" onClick={() => genAll(artRows)} disabled={!artRows.some((s) => assetsPending(s) > 0)}>Gerar pendentes</Button>
              {/* artes geradas antes da aprovação automática ainda podem estar "gerada": publica de uma vez */}
              {artRows.some((s) => s.assets.some((a) => a.status === "gerada")) && <Button icon="check" onClick={() => approveAll(artRows)}>Publicar geradas antigas</Button>}
            </span>}
          </div>
          {artRows.length === 0
            ? <Empty inPanel icon="check-circle" title="Tudo pronto" text="Todos os palestrantes filtrados já têm as 3 peças no link público." action={<Button onClick={() => setArtFilter("todos")}>Ver todos</Button>} />
            : <div className="arts">
              {artRows.map((s) => (
                <article className="arts__row" key={s.id}>
                  <div className="arts__who">
                    <button type="button" className="arts__whobtn" onClick={() => setViewing(s)}>
                      <Thumb s={s} />
                      <span className="person-cell__tx"><span className="ds-text-backoffice-label-md ellipsis">{s.name}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{s.company}</span></span>
                    </button>
                    <span className="row-g" style={{ gap: "var(--space-100)" }}><StatusTag status={s.status} />
                      <button type="button" className="aib" data-tip="Copiar link público" aria-label={`Copiar link público de ${s.name}`} onClick={() => copyLink(s)}><Icon name="link" size={16} /></button>
                      <a className="aib" data-tip="Abrir link público" aria-label={`Abrir link público de ${s.name}`} href={publicUrl(s)} target="_blank" rel="noreferrer"><Icon name="arrow-square-out" size={16} /></a>
                    </span>
                  </div>
                  {ASSET_KINDS.map(({ kind }) => <AssetSlot key={kind} s={s} kind={kind} talk={firstTalk(s.id)} canEdit={canEdit} onChange={(p, m) => setAsset(s, kind, p, m)} onView={(a) => setArtView({ s, a })} />)}
                </article>
              ))}
            </div>}
        </Panel>
      )}

      {/* Ver cadastro */}
      <Drawer open={!!viewing} onClose={() => { setViewing(null); setShowCpf(false); }} title={viewing?.name ?? ""} subtitle={viewing ? `${viewing.role} · ${viewing.company}` : ""} wide
        footer={viewing && <>
          <a className="btn btn--secondary ds-text-backoffice-label-md grow" href={waLink(viewing.whatsapp)} target="_blank" rel="noreferrer"><Icon name="whatsapp-logo" />WhatsApp</a>
          <Button variant="secondary" icon={viewing.published ? "eye-slash" : "globe"} onClick={() => togglePublish(viewing)}>{viewing.published ? "Despublicar" : "Publicar"}</Button>
          <Button variant="primary" icon="pencil-simple" onClick={() => { openEdit(viewing); setViewing(null); }}>Editar</Button>
        </>}>
        {viewing && <>
          <div className="row-g" style={{ gap: "var(--space-400)", alignItems: "flex-start" }}>
            <Thumb s={viewing} lg />
            <div className="stack" style={{ gap: "var(--space-200)" }}>
              <div className="row-g"><StatusTag status={viewing.status} /><CatTag c={viewing.category} /><PublishedTag published={viewing.published} />{viewing.featured && <Tag tone="caution" icon="star">Destaque</Tag>}</div>
              <span className="ds-text-backoffice-body-sm muted">{viewing.photoUrl ? "Foto enviada" : "Sem foto: as artes usam um retrato ilustrativo até a foto chegar"}</span>
            </div>
          </div>
          {canEdit && (
            <div className="fgrid">
              <Select label="Status" value={viewing.status} onChange={(v) => setStatusOf(viewing.id, v)} options={STATUS_OPTS} />
              <Select label="Categoria" value={viewing.category} onChange={(v) => { update(viewing.id, { category: v }); syncView(viewing.id, { category: v }); }} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
            </div>
          )}
          <SpeakerEmails speaker={viewing} canSend={canEdit} userName={user?.name ?? "Equipe"}
            onSent={(emails) => { syncView(viewing.id, { emails }); if (IS_MOCK) update(viewing.id, { emails }); else reload(); }} />
          {cpfDupOf.has(viewing.id) && <Alert tone="warning" title="CPF duplicado">Este CPF também está no cadastro de {cpfDupOf.get(viewing.id)!.map((x) => `${x.name} (${x.email})`).join(", ")}. Confira se é a mesma pessoa.</Alert>}
          {viewing.source === "site" && <Alert tone="info" title="Cadastro enviado pelo formulário público">Recebido em {viewing.submittedAt?.split(" ").map((x, i) => i === 0 ? x.split("-").reverse().join("/") : x).join(" às ")}. Confira os dados antes de publicar.</Alert>}
          <p>{viewing.bio}</p>
          <DescList cols={2} items={[
            { label: "Nome completo", value: viewing.fullName },
            { label: "Nome no site", value: viewing.name },
            { label: "E-mail", value: viewing.email },
            { label: "Telefone", value: <span className="nowrap">{viewing.whatsapp || "—"}</span> },
            { label: "CPF", value: (
              <span className="row-g"><span className="code nowrap">{viewing.cpf ? (showCpf ? viewing.cpf : maskCpf(viewing.cpf)) : "—"}</span>
                {viewing.cpf && canEdit && <button type="button" className="link ds-text-backoffice-label-sm" onClick={() => setShowCpf((v) => !v)}>{showCpf ? "Ocultar" : "Mostrar"}</button>}</span>) },
            { label: "Origem", value: SOURCE_LABEL[viewing.source] },
            { label: "Palestras", value: talksOf(viewing.id).map((t) => t.title).join(" · ") || "Nenhuma ainda" },
          ]} />
          <section className="stack" style={{ gap: "var(--space-300)" }}>
            <div className="row-g" style={{ justifyContent: "space-between" }}>
              <h3 className="ds-text-backoffice-heading-sm">Link público do palestrante</h3>
            </div>
            <div className="file">
              <span className="avatar"><Icon name="globe" size={16} /></span>
              <span className="file__tx"><span className="ellipsis code">{publicUrl(viewing).replace(/^https?:\/\//, "")}</span><span className="ds-text-backoffice-body-sm muted">Artes aprovadas, botões de compartilhar e o cupom para os amigos. Envie para o palestrante.</span></span>
              <button type="button" className="ib" aria-label="Copiar link público" title="Copiar link" onClick={() => copyLink(viewing)}><Icon name="copy" /></button>
              <a className="ib" href={waLink(viewing.whatsapp, `Olá, ${viewing.name.split(" ")[0]}! Suas artes do SmartSummit 2027 estão prontas: ${publicUrl(viewing)}`)} target="_blank" rel="noreferrer" aria-label="Enviar link pelo WhatsApp" title="Enviar pelo WhatsApp"><Icon name="whatsapp-logo" /></a>
              <a className="ib" href={publicUrl(viewing)} target="_blank" rel="noreferrer" aria-label="Abrir link público" title="Abrir"><Icon name="arrow-square-out" /></a>
            </div>
          </section>
          <section className="stack" style={{ gap: "var(--space-300)" }}>
            <h3 className="ds-text-backoffice-heading-sm">Artes de marketing</h3>
            <div className="arts__trio">{ASSET_KINDS.map(({ kind }) => <AssetSlot key={kind} compact s={viewing} kind={kind} talk={firstTalk(viewing.id)} canEdit={canEdit} onChange={(p, m) => setAsset(viewing, kind, p, m)} onView={(a) => setArtView({ s: viewing, a })} />)}</div>
          </section>
          <section className="stack" style={{ gap: "var(--space-300)" }}>
            <h3 className="ds-text-backoffice-heading-sm">Cupons Sympla</h3>
            <CouponCard kind="friends" name={viewing.name} value={viewing.coupons.friends} readOnly={!canEdit} onCopy={(m) => toast(m, { icon: "copy" })} onChange={(c) => saveCoupon(viewing, "friends", c)} error={couponError(viewing.coupons.friends)} />
            <CouponCard kind="free" name={viewing.name} value={viewing.coupons.free} readOnly={!canEdit} onCopy={(m) => toast(m, { icon: "copy" })} onChange={(c) => saveCoupon(viewing, "free", c)} error={couponError(viewing.coupons.free)} />
          </section>
          <Alert tone="info" title="Dado pessoal com acesso restrito">CPF e telefone só aparecem para perfis com permissão, e cada visualização do CPF fica registrada no log (LGPD).</Alert>
          {viewing.internalNotes && <DescList cols={2} items={[{ label: "Observações internas", value: <span style={{ whiteSpace: "pre-line" }}>{viewing.internalNotes}</span> }]} />}
        </>}
      </Drawer>

      {/* Criar / editar */}
      <Drawer open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? "Editar palestrante" : "Novo palestrante"} subtitle="Os campos sem “(opcional)” são obrigatórios." wide
        footer={<><Button variant="tertiary" onClick={() => setEditing(null)}>Cancelar</Button><Button variant="primary" onClick={save}>{editing?.id ? "Salvar alterações" : "Cadastrar palestrante"}</Button></>}>
        {editing && <>
          {Object.keys(errors).length > 0 && <Alert tone="critical" title="Corrija os campos destacados">{Object.values(errors).join(" ")}</Alert>}
          <FormSection title="Como aparece no site">
            <div className="fgrid">
              <TextField className="s2" label="Nome completo" value={editing.fullName} onChange={(v) => setE("fullName", v.slice(0, L.fullName))} error={errors.fullName} help={`${editing.fullName.length}/${L.fullName}`} />
              <TextField label="Nome para exibição" value={editing.name} onChange={(v) => setE("name", v.slice(0, L.name))} error={errors.name} help={`${editing.name.length}/${L.name} · nos cards e na programação`} />
              <TextField label="Cargo/Função" value={editing.role} onChange={(v) => setE("role", v.slice(0, L.role))} error={errors.role} help={`${editing.role.length}/${L.role}`} />
              <TextField label="Empresa" value={editing.company} onChange={(v) => setE("company", v.slice(0, L.company))} error={errors.company} help={`${editing.company.length}/${L.company}`} />
              <TextArea className="s3" label="Mini bio" optional value={editing.bio} onChange={(v) => setE("bio", v)} max={L.bio} help="Aparece no card e na página do palestrante." />
              <div className="row-g s3" style={{ gap: "var(--space-400)", alignItems: "center" }}>
                <Thumb s={editing} lg />
                <div className="grow"><UploadField label="Foto para o site" help="JPG, PNG ou WebP até 5 MB, mínimo 800 × 800 px, de preferência quadrada (se não for, é cortada ao centro). Ao salvar, o sistema gera as artes de feed, stories e site com esta foto." accept="image/jpeg,image/png,image/webp" error={errors.photo}
                  onPick={async (f) => { try { await checkPhoto(f); setE("photoUrl", await db.uploadFile("speaker-photos", f, "team")); setErrors(({ photo: _p, ...rest }) => rest); } catch (m) { setErrors((p) => ({ ...p, photo: String(m) })); } }} /></div>
              </div>
            </div>
          </FormSection>
          <FormSection title="Contato e dados pessoais" description="CPF e contatos ficam restritos a perfis autorizados.">
            <div className="fgrid">
              <TextField label="E-mail" value={editing.email} onChange={(v) => setE("email", v)} error={errors.email} inputMode="email" />
              <TextField label="Telefone para contato" optional value={editing.whatsapp} onChange={(v) => setE("whatsapp", formatPhone(v))} error={errors.whatsapp} inputMode="tel" placeholder="(21) 90000-0000" />
              <TextField label="CPF" optional value={editing.cpf} onChange={(v) => setE("cpf", formatCpf(v))} error={errors.cpf} inputMode="numeric" placeholder="000.000.000-00" />
            </div>
          </FormSection>
          <FormSection title="Curadoria e gestão">
            <div className="fgrid">
              <Select label="Status" value={editing.status} onChange={(v) => setE("status", v)} options={STATUS_OPTS} />
              <Select label="Categoria do palestrante" value={editing.category} onChange={(v) => setE("category", v)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} />
            </div>
            <Toggle checked={editing.published} onChange={(v) => setE("published", v)} label="Publicar no site" description="Aparece na página Palestrantes assim que salvar." disabled={!can("palestrantes", "publicar")} />
            <Toggle checked={editing.featured} onChange={(v) => setE("featured", v)} label="Destaque na home" description="Entra na primeira linha de palestrantes da página inicial." />
            <TextArea label="Observações internas" optional value={editing.internalNotes} onChange={(v) => setE("internalNotes", v)} max={500} help="Não aparecem no site." />
          </FormSection>
          <FormSection title="Cupons Sympla" description="Gere o código aqui, crie o mesmo cupom na Sympla e clique em “Já criei na Sympla”. Os códigos começam com PAL-.">
            <CouponCard kind="friends" name={editing.name} value={editing.coupons.friends} error={errors.couponFriends} onCopy={(m) => toast(m, { icon: "copy" })} onChange={(c) => setE("coupons", { ...editing.coupons, friends: c })} />
            <CouponCard kind="free" name={editing.name} value={editing.coupons.free} error={errors.couponFree} onCopy={(m) => toast(m, { icon: "copy" })} onChange={(c) => setE("coupons", { ...editing.coupons, free: c })} />
          </FormSection>
        </>}
      </Drawer>

      {/* Ver arte */}
      <Modal open={!!artView} onClose={() => setArtView(null)} title={artView ? `${ASSET_KINDS.find((k) => k.kind === artView.a.kind)!.label} · ${artView.s.name}` : ""} width="md"
        footer={<><Button variant="tertiary" onClick={() => setArtView(null)}>Fechar</Button>
          {artView && canEdit && assetOf(artView.s, artView.a.kind).status === "gerada" && <Button icon="check" onClick={() => { setAsset(artView.s, artView.a.kind, { status: "aprovada" }, `${ASSET_KINDS.find((k) => k.kind === artView.a.kind)!.label} de ${artView.s.name} aprovada.`); setArtView(null); }}>Publicar</Button>}
          {artView && <Button variant="primary" icon="download-simple" onClick={() => downloadAsset(artView.s, artView.a, firstTalk(artView.s.id))}>Baixar PNG</Button>}</>}>
        {artView && <div className="arts__big">
          <AssetPreview big s={artView.s} a={artView.a} talk={firstTalk(artView.s.id)} ratio={ASSET_KINDS.find((k) => k.kind === artView.a.kind)!.ratio} />
          <span className="ds-text-backoffice-body-sm muted">{artView.a.mode === "upload" ? `${artView.a.fileName ?? "Arquivo"} · enviado por ${artView.a.by ?? "equipe"}` : "Gerada automaticamente a partir da foto"}{artView.a.at ? ` em ${artView.a.at.slice(8, 10)}/${artView.a.at.slice(5, 7)}` : ""} · {ASSET_KINDS.find((k) => k.kind === artView.a.kind)!.size}</span>
        </div>}
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title="Excluir palestrante?"
        text={<>O cadastro de <b>{deleting?.name}</b>, as artes e os cupons serão excluídos (os cupons já criados na Sympla precisam ser desativados lá). As palestras continuam, sem este palestrante. Essa ação não pode ser desfeita.</>}
        onConfirm={() => { if (deleting) { remove(deleting.id); toast(`${deleting.name} excluído.`); } }} />
      <ImportWizard open={importOpen} onClose={() => { setImportOpen(false); }} config={importCfg} />
    </>
  );
}
