"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db } from "@/lib/data";
import type { TicketCategory, TicketItem, TicketSale } from "@/lib/data/types";
import { freeQty, paidQty, ticketLines } from "@/lib/tickets";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID, useAdmin } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText } from "@/components/ds/DataTable";
import { Alert, Button, DescList, IconButton, KpiPanel, PageHeader, Panel, Progress, Tabs, Tag } from "@/components/ds/primitives";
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
const symplaRef = (url?: string) => url?.trim().match(/(?:^|\/)(\d{5,})(?:[/?#]|$)/)?.[1] ?? "";
type Source = NonNullable<TicketSale["source"]>;
const SOURCE_LABEL: Record<Source, string> = { evento: "Evento", festa: "Festa de 10 anos" };
const sourceOf = (s: TicketSale): Source => s.source ?? "evento";

type SymplaSale = { orderCode: string; buyerName: string; email: string; ticketName: string; quantity: number; amount: number; date: string; status: TicketSale["status"]; coupon?: string; items: TicketItem[] };
type SyncState = { at?: string; busy: boolean; error?: string; unmatched: string[] };

export default function SalesPage() {
  const toast = useToast();
  const { event, user } = useAdmin();
  const sales = useCollection(db.ticketSales, { eventId: EVENT_ID });
  const cats = useCollection(db.ticketCategories, { eventId: EVENT_ID });
  const imps = useCollection(db.ticketImports, { eventId: EVENT_ID });
  const [tab, setTab] = useState<"pedidos" | "categorias" | "cupons" | "importacoes">("pedidos");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [st, setSt] = useState("");
  const [kind, setKind] = useState("");
  const [view, setView] = useState<"geral" | Source>("geral");
  const [period, setPeriod] = useState("");
  const [imp, setImp] = useState(false);
  const [catEdit, setCatEdit] = useState<TicketCategory | null>(null);

  const [sync, setSync] = useState<SyncState>({ busy: false, unmatched: [] });
  const autoRan = useRef(false);

  /** Busca os pedidos dos dois eventos na Sympla e grava só o que é novo ou mudou (nº do pedido é a chave). */
  const syncSympla = useCallback(async (silent = false) => {
    const refs = ([["evento", symplaRef(event?.symplaUrl)], ["festa", symplaRef(event?.partySymplaUrl)]] as const).filter(([, ref]) => ref);
    if (!refs.length) { if (!silent) toast("Cadastre o link da Sympla da edição em Eventos para sincronizar."); return; }
    setSync((s) => ({ ...s, busy: true, error: undefined }));
    const current = new Map(sales.items.map((s) => [s.orderCode.toLowerCase(), s]));
    const unmatched: string[] = [], errors: string[] = [];
    let total = 0, created = 0, updated = 0;
    for (const [source, ref] of refs) { // um evento com erro não impede o outro
      try {
        const res = await fetch(`/api/sympla/orders?ref=${ref}`, { cache: "no-store" });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || `Erro ${res.status}`);
        const list = body.sales as SymplaSale[];
        total += list.length;
        // as categorias e a lotação são do evento principal; na festa vale o nome do produto
        const catOf = (name: string) => (source === "evento" ? cats.items.find((c) => norm(c.name) === norm(name))?.id ?? null : null);
        const changed = list.map((o) => ({ ...o, categoryId: catOf(o.ticketName), date: o.date || TODAY })).filter((o) => {
          const c = current.get(o.orderCode.toLowerCase());
          return !c || sourceOf(c) !== source || c.buyerName !== o.buyerName || c.email !== o.email || c.categoryId !== o.categoryId || c.quantity !== o.quantity || c.amount !== o.amount || c.date !== o.date || c.status !== o.status || (c.coupon ?? "") !== (o.coupon ?? "") || JSON.stringify(c.items ?? []) !== JSON.stringify(o.items);
        });
        const missing = source === "evento" ? [...new Set(list.filter((o) => o.ticketName && !catOf(o.ticketName)).map((o) => o.ticketName))] : [];
        unmatched.push(...missing);
        if (changed.length) {
          const novos = changed.filter((o) => !current.has(o.orderCode.toLowerCase())).length;
          const log = await imps.create({ eventId: EVENT_ID, fileName: `Sincronização API Sympla · ${SOURCE_LABEL[source]}`, importedAt: `${dateBR(TODAY)} ${new Date().toTimeString().slice(0, 5)}`, user: user?.name ?? "Equipe", rows: list.length, created: novos, updated: changed.length - novos, duplicates: 0, errors: missing.length });
          await db.ticketSales.upsertMany(changed.map((o) => ({ eventId: EVENT_ID, source, orderCode: o.orderCode, buyerName: o.buyerName, email: o.email, categoryId: o.categoryId, quantity: o.quantity, amount: o.amount, date: o.date, status: o.status, coupon: o.coupon, items: o.items, importId: log.id })), "orderCode");
          created += novos;
          updated += changed.length - novos;
        }
      } catch (e) {
        errors.push(`${SOURCE_LABEL[source]}: ${(e as Error).message}`);
      }
    }
    if (created || updated) {
      await sales.reload();
      toast(`Sympla: ${num(created)} pedidos novos e ${num(updated)} atualizados.`);
    } else if (!silent && !errors.length) toast(total ? "Tudo certo: os pedidos já estão em dia com a Sympla." : "Nenhum pedido na Sympla ainda.");
    if (errors.length && !silent) toast(`Não foi possível sincronizar: ${errors.join(" · ")}`);
    setSync({ busy: false, at: errors.length === refs.length ? undefined : new Date().toTimeString().slice(0, 5), unmatched, error: errors.join(" · ") || undefined });
  }, [event?.symplaUrl, event?.partySymplaUrl, cats.items, sales.items, imps, user?.name, toast]);

  // sincroniza sozinho ao abrir a tela, depois que os dados locais carregaram
  useEffect(() => {
    if (autoRan.current || sales.loading || cats.loading || !event) return;
    autoRan.current = true;
    void syncSympla(true);
  }, [sales.loading, cats.loading, event, syncSympla]);

  /** Categoria do cadastro com o mesmo nome do produto; sem ela, o nome do produto como veio da Sympla. */
  const catByName = (name: string) => cats.items.find((c) => norm(c.name) === norm(name));
  const linesOf = (s: TicketSale) => ticketLines(s, cats.items.find((c) => c.id === s.categoryId)?.name ?? "—")
    .map((l) => ({ ...l, name: catByName(l.name)?.name ?? l.name }));
  const productName = (s: TicketSale) => linesOf(s).map((l) => l.name).filter((n, i, a) => a.indexOf(n) === i).join(", ");
  /** Pedidos do recorte escolhido (geral, evento ou festa): tudo abaixo parte daqui. */
  const scoped = view === "geral" ? sales.items : sales.items.filter((s) => sourceOf(s) === view);
  const products = [...new Set(scoped.flatMap((s) => linesOf(s).map((l) => l.name)))].sort();
  const rows = useMemo(() => scoped.filter((s) => matchText(q, s.orderCode, s.buyerName, s.email, s.coupon ?? "") && (!cat || linesOf(s).some((l) => l.name === cat)) && (!st || s.status === st) && (!period || s.date >= period)
    && (!kind || (kind === "pago" ? paidQty(s) > 0 : kind === "cortesia" ? freeQty(s) > 0 : !!s.coupon))), [sales.items, cats.items, q, cat, st, period, kind, view]);
  const ok = scoped.filter((s) => s.status === "aprovado");
  const paid = ok.reduce((a, s) => a + paidQty(s), 0);
  const free = ok.reduce((a, s) => a + freeQty(s), 0);
  const rev = ok.reduce((a, s) => a + s.amount, 0);
  const okLines = ok.flatMap(linesOf);
  const sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);
  /** Cupons usados em pedidos aprovados, um por código. */
  const coupons = [...new Set(ok.flatMap((s) => (s.coupon ? [s.coupon] : [])))].map((code) => {
    const list = ok.filter((s) => s.coupon === code);
    return { id: code, orders: list.length, tickets: sum(list, (s) => s.quantity), paid: sum(list, paidQty), free: sum(list, freeQty), revenue: sum(list, (s) => s.amount) };
  }).sort((a, b) => b.tickets - a.tickets);
  const couponTickets = sum(coupons, (c) => c.tickets);
  const eventLines = ok.filter((s) => sourceOf(s) === "evento").flatMap(linesOf);
  const ticketGoal = event?.ticketGoal || 1, partyGoal = event?.partyRevenueGoal || 0;
  const bySource = (["evento", "festa"] as const).map((source) => {
    const list = sales.items.filter((s) => s.status === "aprovado" && sourceOf(s) === source);
    const paidN = sum(list, paidQty), revenue = sum(list, (s) => s.amount);
    const goal = source === "evento"
      ? { pct: (paidN / ticketGoal) * 100, text: `${num(paidN)} de ${num(ticketGoal)} ingressos pagos` }
      : partyGoal ? { pct: (revenue / partyGoal) * 100, text: `${brl(revenue)} de ${brl(partyGoal)}` } : null;
    return { source, paid: paidN, free: sum(list, freeQty), revenue, coupons: sum(list.filter((s) => s.coupon), (s) => s.quantity), goal };
  });
  const goalHint = view === "evento" ? bySource[0].goal : view === "festa" ? bySource[1].goal : null;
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
          <Button className="hide-sm" icon="download-simple" onClick={() => { downloadCsv("vendas-2027.csv", ["Evento", "Pedido", "Comprador", "E-mail", "Produto", "Qtd", "Pagos", "Cortesias", "Valor", "Data", "Situação", "Cupom"], rows.map((s) => [SOURCE_LABEL[sourceOf(s)], s.orderCode, s.buyerName, s.email, productName(s), s.quantity, paidQty(s), freeQty(s), s.amount.toFixed(2).replace(".", ","), dateBR(s.date), statusLabel(s.status), s.coupon])); toast(`${num(rows.length)} pedidos exportados.`); }}>Exportar relatório</Button>
          <Button className="hide-sm" icon="upload-simple" onClick={() => setImp(true)}>Importar planilha</Button>
          <Button variant="primary" icon="arrows-clockwise" loading={sync.busy} onClick={() => void syncSympla()}>Sincronizar com a Sympla</Button>
        </>} />
      {sync.error && <Alert tone="critical" title="Não foi possível sincronizar com a Sympla">{sync.error}</Alert>}
      {sync.unmatched.length > 0 && <Alert tone="warning" title="Produtos da Sympla sem categoria no sistema">As vendas aparecem com o nome do produto. Para acompanhar a lotação, crie ou renomeie em “Categorias e preços” com o mesmo nome e sincronize de novo: {sync.unmatched.join(", ")}.</Alert>}
      <div className="row-g" role="group" aria-label="Evento ou festa" style={{ flexWrap: "wrap" }}>
        {(["geral", "evento", "festa"] as const).map((v) => (
          <Button key={v} size="sm" variant={view === v ? "primary" : "secondary"} aria-pressed={view === v} onClick={() => { setView(v); setCat(""); if (v === "festa" && tab === "categorias") setTab("pedidos"); }}>{v === "geral" ? "Visão geral" : SOURCE_LABEL[v]}</Button>
        ))}
      </div>
      <KpiPanel loading={sales.loading} items={[
        { label: "Ingressos vendidos (pagos)", value: num(paid), hint: view === "evento" ? <>{pct(goalHint!.pct)} da meta<Progress value={goalHint!.pct} label="Avanço da meta" /></> : `${num(paid + free)} ingressos emitidos no total` },
        { label: "Cortesias (valor zero)", value: num(free), hint: `${pct(paid + free ? (free / (paid + free)) * 100 : 0)} dos ingressos emitidos` },
        { label: "Receita bruta", value: brlShort(rev), hint: view === "festa" && goalHint ? <>{pct(goalHint.pct)} da meta de {brlShort(partyGoal)}<Progress value={goalHint.pct} label="Avanço da meta" /></> : `ticket médio ${brl(paid ? rev / paid : 0)}` },
        { label: "Ingressos com cupom", value: num(couponTickets), hint: `${num(sum(coupons, (c) => c.orders))} pedidos · ${num(coupons.length)} cupons diferentes` },
      ]} />
      {view === "geral" && (
        <div className="grid-2">
          {bySource.map((b) => (
            <Panel key={b.source} title={SOURCE_LABEL[b.source]} description={b.source === "evento" ? "Meta em ingressos pagos" : "Meta em receita"}>
              <div className="pbody stack" style={{ gap: "var(--space-300)" }}>
                <DescList cols={2} items={[
                  { label: "Pagos", value: num(b.paid) }, { label: "Cortesias", value: num(b.free) },
                  { label: "Receita bruta", value: brl(b.revenue) }, { label: "Ingressos com cupom", value: num(b.coupons) },
                ]} />
                {b.goal ? <><Progress value={b.goal.pct} label={`Meta: ${SOURCE_LABEL[b.source]}`} /><span className="ds-text-backoffice-body-sm muted">{pct(b.goal.pct)} da meta · {b.goal.text}</span></>
                  : <span className="ds-text-backoffice-body-sm muted">Sem meta cadastrada. Preencha em Edições do evento.</span>}
              </div>
            </Panel>
          ))}
        </div>
      )}
      <Tabs label="Visões" value={tab} onChange={setTab} items={[{ value: "pedidos" as const, label: "Pedidos", count: scoped.length }, ...(view === "festa" ? [] : [{ value: "categorias" as const, label: "Categorias e preços", count: cats.items.length }]), { value: "cupons", label: "Cupons usados", count: coupons.length }, { value: "importacoes", label: "Histórico de importações", count: imps.items.length }]} />

      {tab === "pedidos" && <>
        <div className="grid-2-1">
          <Panel title="Ingressos por dia" description="Últimos 14 dias · aprovados, pagos e cortesias">
            <BarChart label="Ingressos por dia" labels={last.map((d) => dateShort(d).split(" ")[0])} series={[{ name: "Ingressos", values: last.map((d) => ok.filter((s) => s.date === d).reduce((a, s) => a + s.quantity, 0)) }]} format={(v) => num(Math.round(v))} height={220} />
          </Panel>
          <Panel title="Receita por produto">
            <Donut items={[...new Set(okLines.map((l) => l.name))].map((n) => ({ label: n, value: sum(okLines.filter((l) => l.name === n), (l) => l.revenue) })).filter((i) => i.value > 0)} format={brlShort} center={<><span className="ds-text-backoffice-body-sm muted">Total</span><span className="ds-text-backoffice-heading-md">{brlShort(rev)}</span></>} size={152} />
          </Panel>
        </div>
        <DataTable label="Pedidos" className="tbl--wide" rows={rows} loading={sales.loading} pageSize={12} defaultSort={{ key: "d", dir: "desc" }}
          toolbar={<>
            <SearchInput value={q} onChange={setQ} placeholder="Pedido, comprador, e-mail ou cupom" />
            <Select label="Nome do produto" hideLabel size="sm" value={cat} placeholder="Todos os produtos" options={[{ value: "", label: "Todos os produtos" }, ...products.map((p) => ({ value: p, label: p }))]} onChange={setCat} />
            <Select label="Tipo" hideLabel size="sm" value={kind} placeholder="Pagos e cortesias" options={[{ value: "", label: "Pagos e cortesias" }, { value: "pago", label: "Somente pagos" }, { value: "cortesia", label: "Somente cortesias" }, { value: "cupom", label: "Com cupom" }]} onChange={setKind} />
            <Select label="Situação" hideLabel size="sm" value={st} placeholder="Todas as situações" options={[{ value: "", label: "Todas as situações" }, ...["aprovado", "pendente", "cancelado"].map((v) => ({ value: v, label: statusLabel(v) }))]} onChange={setSt} />
            <Select label="Período" hideLabel size="sm" value={period} placeholder="Todo o período" options={[{ value: "", label: "Todo o período" }, { value: "2026-11-25", label: "Últimos 7 dias" }, { value: "2026-11-02", label: "Últimos 30 dias" }]} onChange={setPeriod} />
          </>}
          columns={[
            { key: "c", header: "Pedido", width: 140, sortValue: (s) => s.orderCode, render: (s) => <span className="code ds-text-backoffice-code-sm">{s.orderCode}</span> },
            { key: "b", header: "Comprador", width: "19%", sortValue: (s) => s.buyerName, render: (s) => <span className="person-cell__tx"><span className="ellipsis">{s.buyerName}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{s.email}</span></span> },
            { key: "k", header: "Nome do produto", sortValue: productName, render: (s) => <span className="person-cell__tx" style={{ whiteSpace: "normal" }}><span>{productName(s)}</span>{view === "geral" && <span className="ds-text-backoffice-body-sm muted">{SOURCE_LABEL[sourceOf(s)]}</span>}</span> },
            { key: "q", header: "Qtd", num: true, width: 88, sortValue: (s) => s.quantity, render: (s) => s.quantity },
            { key: "v", header: "Valor", num: true, width: 116, sortValue: (s) => s.amount, render: (s) => (freeQty(s) === s.quantity ? <Tag tone="info" icon={null}>Cortesia</Tag> : <span title={freeQty(s) ? `Inclui ${freeQty(s)} cortesia(s)` : undefined}>{brl(s.amount)}</span>) },
            { key: "cp", header: "Cupom", width: 132, sortValue: (s) => s.coupon ?? "", hideOnMobile: true, render: (s) => (s.coupon ? <Tag tone="neutral" icon="tag">{s.coupon}</Tag> : <span className="muted">—</span>) },
            { key: "d", header: "Data", width: 128, sortValue: (s) => s.date, render: (s) => dateBR(s.date) },
            { key: "s", header: "Situação", width: 128, sortValue: (s) => s.status, render: (s) => <StatusTag status={s.status} /> },
          ]} />
        <p className="ds-text-backoffice-body-sm muted">Filtrado: {num(sum(rows, paidQty))} pagos · {num(sum(rows, freeQty))} cortesias · {brl(sum(rows, (s) => s.amount))}</p>
      </>}

      {tab === "categorias" && (
        <DataTable label="Categorias de ingresso" rows={cats.items} loading={cats.loading} onRowClick={setCatEdit} columns={[
          { key: "n", header: "Categoria", width: "26%", render: (c) => <span className="row-g">{c.name}{c.kind === "VIP" && <Tag tone="primary" icon="crown">VIP</Tag>}</span> },
          { key: "p", header: "Preço", num: true, width: 120, render: (c) => brl(c.price) },
          { key: "v", header: "Pagos", num: true, width: 96, render: (c) => num(sum(eventLines.filter((l) => l.name === c.name), (l) => l.quantity - l.free)) },
          { key: "f", header: "Cortesias", num: true, width: 104, render: (c) => num(sum(eventLines.filter((l) => l.name === c.name), (l) => l.free)) },
          { key: "o", header: "Lotação", width: "22%", render: (c) => { const v = sum(eventLines.filter((l) => l.name === c.name), (l) => l.quantity); return <span className="cellbar"><Progress value={(v / c.capacity) * 100} label={`Lotação ${c.name}`} /><span className="ds-text-backoffice-body-sm nowrap">{num(v)} / {num(c.capacity)}</span></span>; } },
          { key: "r", header: "Receita", num: true, width: 140, render: (c) => brl(sum(eventLines.filter((l) => l.name === c.name), (l) => l.revenue)) },
          { key: "a", header: "", width: 64, render: (c) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><IconButton icon="pencil-simple" label={`Editar ${c.name}`} onClick={() => setCatEdit(c)} /></span> },
        ]} />
      )}

      {tab === "cupons" && (
        <DataTable label="Cupons usados" rows={coupons} loading={sales.loading} columns={[
          { key: "c", header: "Cupom", width: "30%", sortValue: (c) => c.id, render: (c) => <Tag tone="neutral" icon="tag">{c.id}</Tag> },
          { key: "o", header: "Pedidos", num: true, width: 100, sortValue: (c) => c.orders, render: (c) => num(c.orders) },
          { key: "t", header: "Ingressos", num: true, width: 110, sortValue: (c) => c.tickets, render: (c) => num(c.tickets) },
          { key: "p", header: "Pagos", num: true, width: 90, sortValue: (c) => c.paid, render: (c) => num(c.paid) },
          { key: "f", header: "Cortesias", num: true, width: 104, sortValue: (c) => c.free, render: (c) => num(c.free) },
          { key: "r", header: "Receita", num: true, width: 140, sortValue: (c) => c.revenue, render: (c) => brl(c.revenue) },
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
