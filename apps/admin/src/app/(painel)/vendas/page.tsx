"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "@/lib/data";
import type { TicketCategory, TicketSale } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID, useAdmin } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText } from "@/components/ds/DataTable";
import { Alert, Button, IconButton, KpiPanel, PageHeader, Panel, Progress, Tabs, Tag } from "@/components/ds/primitives";
import { Modal, useToast } from "@/components/ds/overlays";
import { Select, TextField } from "@/components/ds/fields";
import { BarChart, Donut } from "@/components/ds/charts";
import { StatusTag, statusLabel } from "@/components/admin/status";
import { ImportWizard, type ImportConfig } from "@/components/admin/ImportWizard";
import { toIsoDate, toNumber } from "@/lib/spreadsheet";
import { Icon } from "@/components/ds/Icon";
import { brl, brlShort, dateBR, dateShort, num, pct, TODAY } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";

/** Nome de ingresso comparável: sem acento, caixa ou espaços extras. */
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Número do evento no link da Sympla (…/smart-summit-2027/3645571). */
const symplaRef = (url?: string) => url?.match(/\/(\d{5,})(?:[/?#]|$)/)?.[1] ?? "";

type SymplaSale = { orderCode: string; buyerName: string; email: string; ticketName: string; quantity: number; amount: number; date: string; status: TicketSale["status"]; coupon?: string };
type SyncState = { at?: string; busy: boolean; error?: string; unmatched: string[] };

export default function SalesPage() {
  const toast = useToast();
  const { event, user } = useAdmin();
  const sales = useCollection(db.ticketSales, { eventId: EVENT_ID });
  const cats = useCollection(db.ticketCategories, { eventId: EVENT_ID });
  const imps = useCollection(db.ticketImports, { eventId: EVENT_ID });
  const [tab, setTab] = useState<"pedidos" | "categorias" | "importacoes">("pedidos");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [st, setSt] = useState("");
  const [period, setPeriod] = useState("");
  const [imp, setImp] = useState(false);
  const [catEdit, setCatEdit] = useState<TicketCategory | null>(null);

  const [sync, setSync] = useState<SyncState>({ busy: false, unmatched: [] });
  const autoRan = useRef(false);

  /** Busca os pedidos na Sympla e grava só o que é novo ou mudou (nº do pedido é a chave). */
  const syncSympla = useCallback(async (silent = false) => {
    const ref = symplaRef(event?.symplaUrl);
    if (!ref) { if (!silent) toast("Cadastre o link da Sympla da edição em Eventos para sincronizar."); return; }
    setSync((s) => ({ ...s, busy: true, error: undefined }));
    try {
      const res = await fetch(`/api/sympla/orders?ref=${ref}`, { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Erro ${res.status}`);
      const list = body.sales as SymplaSale[];
      const catOf = (name: string) => cats.items.find((c) => norm(c.name) === norm(name))?.id ?? null;
      const current = new Map(sales.items.map((s) => [s.orderCode.toLowerCase(), s]));
      const changed = list.map((o) => ({ ...o, categoryId: catOf(o.ticketName), date: o.date || TODAY })).filter((o) => {
        const c = current.get(o.orderCode.toLowerCase());
        return !c || c.buyerName !== o.buyerName || c.email !== o.email || c.categoryId !== o.categoryId || c.quantity !== o.quantity || c.amount !== o.amount || c.date !== o.date || c.status !== o.status || (c.coupon ?? "") !== (o.coupon ?? "");
      });
      const unmatched = [...new Set(list.filter((o) => o.ticketName && !catOf(o.ticketName)).map((o) => o.ticketName))];
      if (changed.length) {
        const created = changed.filter((o) => !current.has(o.orderCode.toLowerCase())).length;
        const log = await imps.create({ eventId: EVENT_ID, fileName: "Sincronização API Sympla", importedAt: `${dateBR(TODAY)} ${new Date().toTimeString().slice(0, 5)}`, user: user?.name ?? "Equipe", rows: list.length, created, updated: changed.length - created, duplicates: 0, errors: unmatched.length });
        await db.ticketSales.upsertMany(changed.map((o) => ({ eventId: EVENT_ID, orderCode: o.orderCode, buyerName: o.buyerName, email: o.email, categoryId: o.categoryId, quantity: o.quantity, amount: o.amount, date: o.date, status: o.status, coupon: o.coupon, importId: log.id })), "orderCode");
        await sales.reload();
        toast(`Sympla: ${num(created)} pedidos novos e ${num(changed.length - created)} atualizados.`);
      } else if (!silent) toast(list.length ? "Tudo certo: os pedidos já estão em dia com a Sympla." : "Nenhum pedido na Sympla ainda.");
      setSync({ busy: false, at: new Date().toTimeString().slice(0, 5), unmatched });
    } catch (e) {
      setSync((s) => ({ ...s, busy: false, error: (e as Error).message }));
      if (!silent) toast(`Não foi possível sincronizar: ${(e as Error).message}`);
    }
  }, [event?.symplaUrl, cats.items, sales.items, imps, user?.name, toast]);

  // sincroniza sozinho ao abrir a tela, depois que os dados locais carregaram
  useEffect(() => {
    if (autoRan.current || sales.loading || cats.loading || !event) return;
    autoRan.current = true;
    void syncSympla(true);
  }, [sales.loading, cats.loading, event, syncSympla]);

  const catName = (id: string | null) => cats.items.find((c) => c.id === id)?.name ?? "—";
  const rows = useMemo(() => sales.items.filter((s) => matchText(q, s.orderCode, s.buyerName, s.email) && (!cat || s.categoryId === cat) && (!st || s.status === st) && (!period || s.date >= period)), [sales.items, q, cat, st, period]);
  const ok = sales.items.filter((s) => s.status === "aprovado");
  const qty = ok.reduce((a, s) => a + s.quantity, 0);
  const rev = ok.reduce((a, s) => a + s.amount, 0);
  const last = Array.from({ length: 14 }).map((_, i) => new Date(Date.parse(TODAY + "T12:00:00Z") - (13 - i) * 86400000).toISOString().slice(0, 10));

  const importCfg: ImportConfig = {
    entity: "pedidos da Sympla", dupKey: "orderCode", sampleFile: "sympla-pedidos-2026-12-02.xlsx",
    fields: [{ key: "orderCode", label: "Nº do pedido", required: true }, { key: "buyerName", label: "Comprador", required: true }, { key: "email", label: "E-mail" }, { key: "category", label: "Tipo de ingresso", required: true }, { key: "quantity", label: "Quantidade", required: true }, { key: "amount", label: "Valor", required: true }, { key: "status", label: "Situação", required: true }, { key: "date", label: "Data" }],
    sourceColumns: ["Pedido", "Comprador", "E-mail do comprador", "Ingresso", "Qtd", "Valor (R$)", "Situação", "Data da compra"],
    autoMap: { Pedido: "orderCode", Comprador: "buyerName", "E-mail do comprador": "email", Ingresso: "category", Qtd: "quantity", "Valor (R$)": "amount", "Situação": "status", "Data da compra": "date" },
    sampleRows: [
      { Pedido: "SYM-48299001", Comprador: "Rafaela Prado", "E-mail do comprador": "rafaela.prado@exemplo.com", Ingresso: "VIP · 2 dias", Qtd: "2", "Valor (R$)": "3380,00", "Situação": "Aprovado", "Data da compra": "2026-12-01" },
      { Pedido: "SYM-48299038", Comprador: "Henrique Dias", "E-mail do comprador": "henrique.dias@exemplo.com", Ingresso: "Feira Normal · 2 dias", Qtd: "1", "Valor (R$)": "490,00", "Situação": "Aprovado", "Data da compra": "2026-12-01" },
      { Pedido: sales.items.find((s) => s.status === "pendente")?.orderCode ?? "SYM-1", Comprador: sales.items.find((s) => s.status === "pendente")?.buyerName ?? "—", "E-mail do comprador": "", Ingresso: "Feira Normal · 1 dia", Qtd: "1", "Valor (R$)": "290,00", "Situação": "Aprovado", "Data da compra": "2026-11-29" },
      { Pedido: "SYM-48299038", Comprador: "Henrique Dias", "E-mail do comprador": "henrique.dias@exemplo.com", Ingresso: "Feira Normal · 2 dias", Qtd: "1", "Valor (R$)": "490,00", "Situação": "Aprovado", "Data da compra": "2026-12-01" },
      { Pedido: "SYM-48299075", Comprador: "Tríade Gestão", "E-mail do comprador": "eventos@triade.com.br", Ingresso: "Camarote Premium", Qtd: "12", "Valor (R$)": "0,00", "Situação": "Aprovado", "Data da compra": "2026-12-02" },
      { Pedido: "SYM-48299112", Comprador: "Lia Monteiro", "E-mail do comprador": "lia.m@exemplo.com", Ingresso: "VIP · 1 dia", Qtd: "1", "Valor (R$)": "990,00", "Situação": "Pendente", "Data da compra": "2026-12-02" },
    ],
    classify: (r) => {
      if (!cats.items.some((c) => c.name === r.category)) return { status: "erro", message: `Pedido ${r.orderCode}: tipo de ingresso “${r.category}” não existe nas categorias da edição.` };
      return sales.items.some((s) => s.orderCode === r.orderCode) ? { status: "atualizar", message: "Pedido já importado: a situação será atualizada." } : { status: "novo" };
    },
    onConfirm: async (rows, _mode, meta) => {
      // registra a importação primeiro (as vendas apontam para ela)
      const imp = await imps.create({ eventId: EVENT_ID, fileName: meta.fileName, importedAt: `${dateBR(TODAY)} ${new Date().toTimeString().slice(0, 5)}`, user: user?.name ?? "Equipe", rows: meta.total, created: 0, updated: 0, duplicates: meta.duplicates, errors: meta.errors });
      const mapped = rows.map((r) => ({
        eventId: EVENT_ID, orderCode: r.orderCode, buyerName: r.buyerName, email: r.email, categoryId: cats.items.find((c) => c.name === r.category)!.id,
        quantity: Number(r.quantity) || 1, amount: toNumber(r.amount), date: toIsoDate(r.date ?? "") || TODAY,
        status: (r.status.toLowerCase().startsWith("aprov") ? "aprovado" : r.status.toLowerCase().startsWith("cancel") ? "cancelado" : "pendente") as TicketSale["status"], importId: imp.id,
      }));
      const r = await db.ticketSales.upsertMany(mapped, "orderCode");
      await imps.update(imp.id, { created: r.created, updated: r.updated });
      await sales.reload();
      return r;
    },
  };

  return (
    <>
      <PageHeader crumbs={[{ label: "Comercial" }, { label: "Vendas de ingressos" }]} title="Vendas de ingressos"
        description={<>Pedidos da Sympla, sincronizados pela API ao abrir a tela. {sync.busy ? "Sincronizando…" : sync.at ? `Última sincronização: hoje às ${sync.at}.` : `Última atualização: ${imps.items[0]?.importedAt ?? "—"}.`}</>}
        actions={<>
          <Button className="hide-sm" icon="download-simple" onClick={() => { downloadCsv("vendas-2027.csv", ["Pedido", "Comprador", "E-mail", "Categoria", "Qtd", "Valor", "Data", "Situação", "Cupom"], rows.map((s) => [s.orderCode, s.buyerName, s.email, catName(s.categoryId), s.quantity, s.amount.toFixed(2).replace(".", ","), dateBR(s.date), statusLabel(s.status), s.coupon])); toast(`${num(rows.length)} pedidos exportados.`); }}>Exportar relatório</Button>
          <Button className="hide-sm" icon="upload-simple" onClick={() => setImp(true)}>Importar planilha</Button>
          <Button variant="primary" icon="arrows-clockwise" loading={sync.busy} onClick={() => void syncSympla()}>Sincronizar com a Sympla</Button>
        </>} />
      {sync.error && <Alert tone="critical" title="Não foi possível sincronizar com a Sympla">{sync.error}</Alert>}
      {sync.unmatched.length > 0 && <Alert tone="warning" title="Ingressos da Sympla sem categoria no sistema">Crie ou renomeie em “Categorias e preços” com o mesmo nome da Sympla e sincronize de novo: {sync.unmatched.join(", ")}.</Alert>}
      <KpiPanel loading={sales.loading} items={[
        { label: "Ingressos vendidos", value: num(qty), hint: `${num(ok.length)} pedidos aprovados` },
        { label: "Receita bruta", value: brlShort(rev), hint: "antes da taxa da Sympla" },
        { label: "Ticket médio por ingresso", value: brl(qty ? rev / qty : 0) },
        { label: "Meta da edição", value: pct((qty / (event?.ticketGoal ?? 1)) * 100), hint: <Progress value={(qty / (event?.ticketGoal ?? 1)) * 100} label="Avanço da meta" /> },
      ]} />
      <Tabs label="Visões" value={tab} onChange={setTab} items={[{ value: "pedidos", label: "Pedidos", count: sales.items.length }, { value: "categorias", label: "Categorias e preços", count: cats.items.length }, { value: "importacoes", label: "Histórico de importações", count: imps.items.length }]} />

      {tab === "pedidos" && <>
        <div className="grid-2-1">
          <Panel title="Ingressos por dia" description="Últimos 14 dias · aprovados">
            <BarChart label="Ingressos por dia" labels={last.map((d) => dateShort(d).split(" ")[0])} series={[{ name: "Ingressos", values: last.map((d) => ok.filter((s) => s.date === d).reduce((a, s) => a + s.quantity, 0)) }]} format={(v) => num(Math.round(v))} height={220} />
          </Panel>
          <Panel title="Receita por categoria">
            <Donut items={cats.items.map((c) => ({ label: c.name, value: ok.filter((s) => s.categoryId === c.id).reduce((a, s) => a + s.amount, 0) }))} format={brlShort} center={<><span className="ds-text-backoffice-body-sm muted">Total</span><span className="ds-text-backoffice-heading-md">{brlShort(rev)}</span></>} size={152} />
          </Panel>
        </div>
        <DataTable label="Pedidos" rows={rows} loading={sales.loading} pageSize={12} defaultSort={{ key: "d", dir: "desc" }}
          toolbar={<>
            <SearchInput value={q} onChange={setQ} placeholder="Pedido, comprador ou e-mail" />
            <Select label="Categoria" hideLabel size="sm" value={cat} placeholder="Todas as categorias" options={[{ value: "", label: "Todas as categorias" }, ...cats.items.map((c) => ({ value: c.id, label: c.name }))]} onChange={setCat} />
            <Select label="Situação" hideLabel size="sm" value={st} placeholder="Todas as situações" options={[{ value: "", label: "Todas as situações" }, ...["aprovado", "pendente", "cancelado"].map((v) => ({ value: v, label: statusLabel(v) }))]} onChange={setSt} />
            <Select label="Período" hideLabel size="sm" value={period} placeholder="Todo o período" options={[{ value: "", label: "Todo o período" }, { value: "2026-11-25", label: "Últimos 7 dias" }, { value: "2026-11-02", label: "Últimos 30 dias" }]} onChange={setPeriod} />
          </>}
          columns={[
            { key: "c", header: "Pedido", width: 150, sortValue: (s) => s.orderCode, render: (s) => <span className="code ds-text-backoffice-code-sm">{s.orderCode}</span> },
            { key: "b", header: "Comprador", width: "24%", sortValue: (s) => s.buyerName, render: (s) => <span className="person-cell__tx"><span className="ellipsis">{s.buyerName}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{s.email}</span></span> },
            { key: "k", header: "Categoria", sortValue: (s) => catName(s.categoryId), render: (s) => catName(s.categoryId) },
            { key: "q", header: "Qtd", num: true, width: 88, sortValue: (s) => s.quantity, render: (s) => s.quantity },
            { key: "v", header: "Valor", num: true, width: 128, sortValue: (s) => s.amount, render: (s) => <span title={s.coupon ? `Cupom ${s.coupon}` : undefined}>{brl(s.amount)}</span> },
            { key: "cp", header: "Cupom", width: 120, render: (s) => (s.coupon ? <Tag tone="neutral" icon="tag">{s.coupon}</Tag> : <span className="muted">—</span>), hideOnMobile: true },
            { key: "d", header: "Data", width: 112, sortValue: (s) => s.date, render: (s) => dateBR(s.date) },
            { key: "s", header: "Situação", width: 128, sortValue: (s) => s.status, render: (s) => <StatusTag status={s.status} /> },
          ]} />
        <p className="ds-text-backoffice-body-sm muted">Filtrado: {num(rows.reduce((a, s) => a + s.quantity, 0))} ingressos · {brl(rows.reduce((a, s) => a + s.amount, 0))}</p>
      </>}

      {tab === "categorias" && (
        <DataTable label="Categorias de ingresso" rows={cats.items} loading={cats.loading} onRowClick={setCatEdit} columns={[
          { key: "n", header: "Categoria", width: "26%", render: (c) => <span className="row-g">{c.name}{c.kind === "VIP" && <Tag tone="primary" icon="crown">VIP</Tag>}</span> },
          { key: "p", header: "Preço", num: true, width: 120, render: (c) => brl(c.price) },
          { key: "v", header: "Vendidos", num: true, width: 104, render: (c) => num(ok.filter((s) => s.categoryId === c.id).reduce((a, s) => a + s.quantity, 0)) },
          { key: "o", header: "Lotação", width: "26%", render: (c) => { const v = ok.filter((s) => s.categoryId === c.id).reduce((a, s) => a + s.quantity, 0); return <span className="cellbar"><Progress value={(v / c.capacity) * 100} label={`Lotação ${c.name}`} /><span className="ds-text-backoffice-body-sm nowrap">{num(v)} / {num(c.capacity)}</span></span>; } },
          { key: "r", header: "Receita", num: true, width: 140, render: (c) => brl(ok.filter((s) => s.categoryId === c.id).reduce((a, s) => a + s.amount, 0)) },
          { key: "a", header: "", width: 64, render: (c) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><IconButton icon="pencil-simple" label={`Editar ${c.name}`} onClick={() => setCatEdit(c)} /></span> },
        ]} />
      )}

      {tab === "importacoes" && (
        <DataTable label="Importações" rows={imps.items} loading={imps.loading} columns={[
          { key: "f", header: "Arquivo", width: "30%", render: (i) => <span className="row-g nowrap"><Icon name="file-text" size={16} /><span className="code ds-text-backoffice-code-sm ellipsis">{i.fileName}</span></span> },
          { key: "d", header: "Quando", width: 160, render: (i) => i.importedAt },
          { key: "u", header: "Por", render: (i) => i.user, hideOnMobile: true },
          { key: "r", header: "Linhas", num: true, width: 80, render: (i) => num(i.rows) },
          { key: "c", header: "Criados", num: true, width: 88, render: (i) => num(i.created) },
          { key: "up", header: "Atualizados", num: true, width: 112, render: (i) => num(i.updated) },
          { key: "x", header: "Ocorrências", width: 200, render: (i) => (i.duplicates || i.errors) ? <span className="row-g">{i.duplicates > 0 && <Tag tone="caution">{i.duplicates} duplicados</Tag>}{i.errors > 0 && <Tag tone="critical">{i.errors} erros</Tag>}</span> : <Tag tone="success">Sem ocorrências</Tag> },
        ]} />
      )}

      <ImportWizard open={imp} onClose={() => setImp(false)} config={importCfg} />
      <Modal open={!!catEdit} onClose={() => setCatEdit(null)} title={`Editar ${catEdit?.name ?? ""}`}
        footer={<><Button variant="tertiary" onClick={() => setCatEdit(null)}>Cancelar</Button><Button variant="primary" onClick={async () => { if (catEdit) { await cats.update(catEdit.id, catEdit); toast("Categoria salva. Atualize o preço também na Sympla."); setCatEdit(null); } }}>Salvar categoria</Button></>}>
        {catEdit && <>
          <TextField label="Nome" value={catEdit.name} onChange={(v) => setCatEdit({ ...catEdit, name: v })} help="Precisa ser igual ao nome do ingresso na Sympla para a importação reconhecer." />
          <div className="fgrid fgrid--2">
            <TextField label="Preço" prefix="R$" value={catEdit.price.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} onChange={(v) => setCatEdit({ ...catEdit, price: Number(v.replace(/\./g, "").replace(",", ".")) || 0 })} inputMode="numeric" />
            <TextField label="Lotação" value={catEdit.capacity} onChange={(v) => setCatEdit({ ...catEdit, capacity: Number(v.replace(/\D/g, "")) })} inputMode="numeric" />
          </div>
        </>}
      </Modal>
    </>
  );
}
