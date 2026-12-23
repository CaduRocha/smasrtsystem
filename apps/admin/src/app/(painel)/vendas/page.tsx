"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { db, IS_MOCK } from "@/lib/data";
import type { TicketCategory, TicketItem, TicketSale } from "@/lib/data/types";
import { freeQty, normName as norm, paidQty, productLines } from "@/lib/tickets";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID, useAdmin } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText } from "@/components/ds/DataTable";
import { Alert, Button, DescList, IconButton, KpiPanel, PageHeader, Panel, Progress, Tabs, Tag } from "@/components/ds/primitives";
import { Modal, useToast } from "@/components/ds/overlays";
import { Select, TextArea, TextField } from "@/components/ds/fields";
import { BarChart, Donut } from "@/components/ds/charts";
import { StatusTag, statusLabel } from "@/components/admin/status";
import { ImportWizard, type ImportConfig } from "@/components/admin/ImportWizard";
import { toIsoDate, toNumber } from "@/lib/spreadsheet";
import { Icon } from "@/components/ds/Icon";
import { brl, brlShort, dateBR, dateShort, num, pct, TODAY } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { buildSalesSummary } from "@/lib/sales-summary";
import { SalesSchedule } from "@/components/admin/SalesSchedule";

/** Número do evento no link da Sympla (…/smart-summit-2027/3645571). */
const symplaRef = (url?: string) => url?.trim().match(/(?:^|\/)(\d{5,})(?:[/?#]|$)/)?.[1] ?? "";
type Source = NonNullable<TicketSale["source"]>;
const SOURCE_LABEL: Record<Source, string> = { evento: "Evento", festa: "Festa de 10 anos" };
const sourceOf = (s: TicketSale): Source => s.source ?? "evento";

type SymplaSale = { orderCode: string; buyerName: string; email: string; ticketName: string; quantity: number; amount: number; date: string; status: TicketSale["status"]; coupon?: string; items: TicketItem[] };
const MAIL_MAX_BYTES = 3 * 1024 * 1024;
const toBase64 = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] ?? ""); r.onerror = () => no(new Error(`Não consegui ler ${f.name}.`)); r.readAsDataURL(f); });
type SyncState = { at?: string; busy: boolean; error?: string };
/** Uma categoria por produto vendido; `record` é o cadastro que guarda a lotação, quando existe. */
type Product = { id: string; price: number; paid: number; free: number; revenue: number; capacity: number; record?: TicketCategory };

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
  const [catEdit, setCatEdit] = useState<Product | null>(null);
  const [mail, setMail] = useState<{ to: string; label: string; note: string; files: File[]; busy: boolean; error?: string } | null>(null);

  const [sync, setSync] = useState<SyncState>({ busy: false });
  const autoRan = useRef(false);

  /** Busca os pedidos dos dois eventos na Sympla e grava só o que é novo ou mudou (nº do pedido é a chave). */
  const syncSympla = useCallback(async (silent = false) => {
    const refs = ([["evento", symplaRef(event?.symplaUrl)], ["festa", symplaRef(event?.partySymplaUrl)]] as const).filter(([, ref]) => ref);
    if (!refs.length) { if (!silent) toast("Cadastre o link da Sympla da edição em Eventos para sincronizar."); return; }
    setSync((s) => ({ ...s, busy: true, error: undefined }));
    const current = new Map(sales.items.map((s) => [s.orderCode.toLowerCase(), s]));
    const errors: string[] = [];
    let total = 0, created = 0, updated = 0;
    for (const [source, ref] of refs) { // um evento com erro não impede o outro
      try {
        const res = await fetch(`/api/sympla/orders?ref=${ref}`, { cache: "no-store" });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || `Erro ${res.status}`);
        const list = body.sales as SymplaSale[];
        total += list.length;
        const catOf = (name: string) => cats.items.find((c) => norm(c.name) === norm(name))?.id ?? null;
        const changed = list.map((o) => ({ ...o, categoryId: catOf(o.ticketName), date: o.date || TODAY })).filter((o) => {
          const c = current.get(o.orderCode.toLowerCase());
          return !c || sourceOf(c) !== source || c.buyerName !== o.buyerName || c.email !== o.email || c.categoryId !== o.categoryId || c.quantity !== o.quantity || c.amount !== o.amount || c.date !== o.date || c.status !== o.status || (c.coupon ?? "") !== (o.coupon ?? "") || JSON.stringify(c.items ?? []) !== JSON.stringify(o.items);
        });
        if (changed.length) {
          const novos = changed.filter((o) => !current.has(o.orderCode.toLowerCase())).length;
          const log = await imps.create({ eventId: EVENT_ID, fileName: `Sincronização API Sympla · ${SOURCE_LABEL[source]}`, importedAt: `${dateBR(TODAY)} ${new Date().toTimeString().slice(0, 5)}`, user: user?.name ?? "Equipe", rows: list.length, created: novos, updated: changed.length - novos, duplicates: 0, errors: 0 });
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
    setSync({ busy: false, at: errors.length === refs.length ? undefined : new Date().toTimeString().slice(0, 5), error: errors.join(" · ") || undefined });
  }, [event?.symplaUrl, event?.partySymplaUrl, cats.items, sales.items, imps, user?.name, toast]);

  // sincroniza sozinho ao abrir a tela, depois que os dados locais carregaram
  useEffect(() => {
    if (autoRan.current || sales.loading || cats.loading || !event) return;
    autoRan.current = true;
    void syncSympla(true);
  }, [sales.loading, cats.loading, event, syncSympla]);

  const linesOf = (s: TicketSale) => productLines(s, cats.items);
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
  /** Métricas por produto (a categoria do ingresso), no recorte escolhido. */
  const productRows: Product[] = [...new Set(okLines.map((l) => l.name))].map((name) => {
    const lines = okLines.filter((l) => l.name === name);
    const record = cats.items.find((c) => c.name === name);
    return {
      id: name, record, capacity: record?.capacity ?? 0,
      price: Math.max(0, ...lines.filter((l) => !l.free).map((l) => l.price)),
      paid: sum(lines, (l) => l.quantity - l.free), free: sum(lines, (l) => l.free), revenue: sum(lines, (l) => l.revenue),
    };
  }).sort((a, b) => b.paid + b.free - (a.paid + a.free));
  /** Só a lotação é digitada; nome e preço vêm da Sympla. */
  const saveCapacity = async (p: Product) => {
    if (p.record) await cats.update(p.record.id, { capacity: p.capacity });
    else await cats.create({ eventId: EVENT_ID, name: p.id, kind: /vip/i.test(p.id) ? "VIP" : "Feira", days: /2\s*dias/i.test(p.id) ? 2 : 1, price: p.price, capacity: p.capacity, perks: [] });
    toast("Lotação salva.");
    setCatEdit(null);
  };
  /** As duas metas são de receita bruta: a do evento é a "Meta de receita" da edição; a da festa, a "Meta de receita da festa". */
  const eventGoal = event?.revenueGoal || 0, partyGoal = event?.partyRevenueGoal || 0;
  const bySource = (["evento", "festa"] as const).map((source) => {
    const list = sales.items.filter((s) => s.status === "aprovado" && sourceOf(s) === source);
    const paidN = sum(list, paidQty), revenue = sum(list, (s) => s.amount);
    const target = source === "evento" ? eventGoal : partyGoal;
    const goal = target ? { pct: (revenue / target) * 100, target, text: `${brl(revenue)} de ${brl(target)}` } : null;
    return { source, paid: paidN, free: sum(list, freeQty), revenue, coupons: sum(list.filter((s) => s.coupon), (s) => s.quantity), goal };
  });
  const goalHint = view === "evento" ? bySource[0].goal : view === "festa" ? bySource[1].goal : null;
  const last = Array.from({ length: 14 }).map((_, i) => new Date(Date.parse(TODAY + "T12:00:00Z") - (13 - i) * 86400000).toISOString().slice(0, 10));

  /** Manda o resumo (evento e festa, sempre os dois) para quem for escolhido, com a data da última sincronização. */
  const sendSummary = async () => {
    if (!mail) return;
    const to = mail.to.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    if (!to.length) return setMail({ ...mail, error: "Informe ao menos um e-mail." });
    const bad = to.find((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
    if (bad) return setMail({ ...mail, error: `E-mail inválido: ${bad}` });
    if (mail.files.reduce((a, f) => a + f.size, 0) > MAIL_MAX_BYTES) return setMail({ ...mail, error: "Os anexos passam de 3 MB no total." });
    setMail({ ...mail, busy: true, error: undefined });
    try {
      if (!IS_MOCK) {
        const attachments = await Promise.all(mail.files.map(async (f) => ({ filename: f.name, content: await toBase64(f) })));
        const syncedAt = `${dateBR(TODAY)} às ${sync.at ?? new Date().toTimeString().slice(0, 5)}`;
        const res = await fetch("/api/sales/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, syncedAt, eventLabel: mail.label.trim(), note: mail.note.trim(), attachments, goals: { total: event?.revenueGoal ?? 0, presale: event?.presaleRevenueGoal ?? 0 }, summary: buildSalesSummary(sales.items, cats.items) }) });
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        if (!res.ok) throw new Error(body?.error ?? `O e-mail não saiu (erro ${res.status}).`);
      }
      toast(`Resumo de vendas enviado para ${to.join(", ")}.`, { icon: "paper-plane-tilt" });
      setMail(null);
    } catch (e) {
      setMail({ ...mail, busy: false, error: e instanceof Error ? e.message : "O e-mail não saiu." });
    }
  };

  const importCfg: ImportConfig = {
    entity: "pedidos da Sympla", dupKey: "orderCode", sampleFile: "sympla-pedidos-2026-12-02.xlsx",
    fields: [{ key: "orderCode", label: "Nº do pedido", required: true }, { key: "buyerName", label: "Comprador", required: true }, { key: "email", label: "E-mail" }, { key: "category", label: "Nome do produto", required: true }, { key: "quantity", label: "Quantidade", required: true }, { key: "amount", label: "Valor", required: true }, { key: "status", label: "Situação", required: true }, { key: "date", label: "Data" }],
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
      if (!r.category?.trim()) return { status: "erro", message: `Pedido ${r.orderCode}: falta o nome do produto.` };
      return sales.items.some((s) => s.orderCode === r.orderCode) ? { status: "atualizar", message: "Pedido já importado: a situação será atualizada." } : { status: "novo" };
    },
    onConfirm: async (rows, _mode, meta) => {
      // registra a importação primeiro (as vendas apontam para ela)
      const imp = await imps.create({ eventId: EVENT_ID, fileName: meta.fileName, importedAt: `${dateBR(TODAY)} ${new Date().toTimeString().slice(0, 5)}`, user: user?.name ?? "Equipe", rows: meta.total, created: 0, updated: 0, duplicates: meta.duplicates, errors: meta.errors });
      const mapped = rows.map((r) => ({
        eventId: EVENT_ID, orderCode: r.orderCode, buyerName: r.buyerName, email: r.email, categoryId: cats.items.find((c) => norm(c.name) === norm(r.category))?.id ?? null,
        items: [{ name: r.category.trim(), price: toNumber(r.amount) / (Number(r.quantity) || 1), quantity: Number(r.quantity) || 1 }],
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
          <SalesSchedule />
          <Button className="hide-sm" icon="paper-plane-tilt" onClick={() => setMail({ to: user?.email ?? "", label: "Bloco 3", note: "", files: [], busy: false })}>Enviar resumo por e-mail</Button>
          <Button className="hide-sm" icon="upload-simple" onClick={() => setImp(true)}>Importar planilha</Button>
          <Button variant="primary" icon="arrows-clockwise" loading={sync.busy} onClick={() => void syncSympla()}>Sincronizar com a Sympla</Button>
        </>} />
      {sync.error && <Alert tone="critical" title="Não foi possível sincronizar com a Sympla">{sync.error}</Alert>}
      <div className="row-g" role="group" aria-label="Evento ou festa" style={{ flexWrap: "wrap" }}>
        {(["geral", "evento", "festa"] as const).map((v) => (
          <Button key={v} size="sm" variant={view === v ? "primary" : "secondary"} aria-pressed={view === v} onClick={() => { setView(v); setCat(""); }}>{v === "geral" ? "Visão geral" : SOURCE_LABEL[v]}</Button>
        ))}
      </div>
      <KpiPanel loading={sales.loading} items={[
        { label: "Ingressos vendidos (pagos)", value: num(paid), hint: `${num(paid + free)} ingressos emitidos no total` },
        { label: "Cortesias (valor zero)", value: num(free), hint: `${pct(paid + free ? (free / (paid + free)) * 100 : 0)} dos ingressos emitidos` },
        { label: "Receita bruta", value: brlShort(rev), hint: view !== "geral" && goalHint ? <>{pct(goalHint.pct)} da meta de {brlShort(goalHint.target)}<Progress value={goalHint.pct} label="Avanço da meta" /></> : `ticket médio ${brl(paid ? rev / paid : 0)}` },
        { label: "Ingressos com cupom", value: num(couponTickets), hint: `${num(sum(coupons, (c) => c.orders))} pedidos · ${num(coupons.length)} cupons diferentes` },
      ]} />
      {view === "geral" && (
        <div className="grid-2">
          {bySource.map((b) => (
            <Panel key={b.source} title={SOURCE_LABEL[b.source]} description="Meta em receita bruta">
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
      <Tabs label="Visões" value={tab} onChange={setTab} items={[{ value: "pedidos" as const, label: "Pedidos", count: scoped.length }, { value: "categorias" as const, label: "Produtos", count: productRows.length }, { value: "cupons", label: "Cupons usados", count: coupons.length }, { value: "importacoes", label: "Histórico de importações", count: imps.items.length }]} />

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
        <DataTable label="Produtos vendidos" rows={productRows} loading={sales.loading} onRowClick={setCatEdit}
          empty={{ title: "Nenhum produto vendido", text: "Os produtos aparecem aqui depois da sincronização com a Sympla." }}
          columns={[
            { key: "n", header: "Nome do produto", width: "30%", sortValue: (p) => p.id, render: (p) => <span style={{ whiteSpace: "normal" }}>{p.id}</span> },
            { key: "p", header: "Preço", num: true, width: 112, sortValue: (p) => p.price, render: (p) => (p.price ? brl(p.price) : <span className="muted">—</span>) },
            { key: "v", header: "Pagos", num: true, width: 90, sortValue: (p) => p.paid, render: (p) => num(p.paid) },
            { key: "f", header: "Cortesias", num: true, width: 132, sortValue: (p) => p.free, render: (p) => num(p.free) },
            { key: "o", header: "Lotação", width: "22%", render: (p) => (p.capacity
              ? <span className="cellbar"><Progress value={((p.paid + p.free) / p.capacity) * 100} label={`Lotação ${p.id}`} /><span className="ds-text-backoffice-body-sm nowrap">{num(p.paid + p.free)} / {num(p.capacity)}</span></span>
              : <span className="ds-text-backoffice-body-sm muted">Não definida</span>) },
            { key: "r", header: "Receita", num: true, width: 132, sortValue: (p) => p.revenue, render: (p) => brl(p.revenue) },
            { key: "a", header: "", width: 64, render: (p) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><IconButton icon="pencil-simple" label={`Definir lotação de ${p.id}`} onClick={() => setCatEdit(p)} /></span> },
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
      <Modal open={!!mail} onClose={() => !mail?.busy && setMail(null)} title="Enviar resumo de vendas"
        footer={<><Button variant="tertiary" onClick={() => setMail(null)} disabled={mail?.busy}>Cancelar</Button><Button variant="primary" icon="paper-plane-tilt" loading={mail?.busy} onClick={() => void sendSummary()}>Enviar e-mail</Button></>}>
        {mail && <>
          <p>O e-mail leva as duas frentes, <b>Evento</b> e <b>Festa de 10 anos</b>, com os dados da última sincronização ({sync.at ? `hoje às ${sync.at}` : imps.items[0]?.importedAt ?? "—"}). Só pedidos aprovados entram.</p>
          <TextField label="Destinatários" value={mail.to} onChange={(v) => setMail({ ...mail, to: v, error: undefined })} type="email" multiple placeholder="nome@empresa.com.br" help="Separe vários e-mails por vírgula (até 10)." error={mail.error} />
          <TextField label="Nome do bloco do evento" optional value={mail.label} onChange={(v) => setMail({ ...mail, label: v })} help="Aparece no título da frente do evento, por exemplo “Frente Evento - Bloco 3”." />
          <TextArea label="Mensagem" optional value={mail.note} onChange={(v) => setMail({ ...mail, note: v })} max={1000} rows={3} help="Aparece logo abaixo da saudação. Para quebrar linha, use Enter ou <br>." />
          <div className="stack" style={{ gap: "var(--space-100)" }}>
            <span className="ds-text-backoffice-label-md">Anexos <span className="muted">(opcional)</span></span>
            <input type="file" multiple aria-label="Anexos" onChange={(e) => { const added = Array.from(e.target.files ?? []); e.target.value = ""; setMail((m) => m && { ...m, files: [...m.files, ...added], error: undefined }); }} />
            {mail.files.map((f, i) => (
              <span key={`${f.name}-${i}`} className="row-g ds-text-backoffice-body-sm">
                <Icon name="file-text" size={16} /><span className="ellipsis grow">{f.name}</span><span className="muted nowrap">{(f.size / 1024 / 1024).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB</span>
                <IconButton icon="x" label={`Remover ${f.name}`} onClick={() => setMail((m) => m && { ...m, files: m.files.filter((_, j) => j !== i) })} />
              </span>
            ))}
            <span className="ds-text-backoffice-body-sm muted">Até 3 MB no total.</span>
          </div>
          {IS_MOCK && <Alert tone="info" title="Modo demonstração">Nada será enviado de verdade sem o banco configurado.</Alert>}
        </>}
      </Modal>
      <Modal open={!!catEdit} onClose={() => setCatEdit(null)} title="Lotação do produto"
        footer={<><Button variant="tertiary" onClick={() => setCatEdit(null)}>Cancelar</Button><Button variant="primary" onClick={() => { if (catEdit) void saveCapacity(catEdit); }}>Salvar lotação</Button></>}>
        {catEdit && <>
          <p>{catEdit.id}</p>
          <TextField label="Lotação" value={catEdit.capacity} onChange={(v) => setCatEdit({ ...catEdit, capacity: Number(v.replace(/\D/g, "")) })} inputMode="numeric" help="Quantidade de ingressos disponíveis. Zero deixa sem lotação definida." />
        </>}
      </Modal>
    </>
  );
}
