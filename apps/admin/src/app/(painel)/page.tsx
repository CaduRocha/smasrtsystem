"use client";
import { freeQty, paidQty, productLines } from "@/lib/tickets";
import Link from "next/link";
import { useMemo } from "react";
import { db } from "@/lib/data";
import { useCollection } from "@/lib/use-collection";
import { useAdmin, EVENT_ID } from "@/components/admin/AdminContext";
import { Alert, Button, KpiPanel, PageHeader, Panel, Progress, Tag } from "@/components/ds/primitives";
import { HBars, LineChart, seriesColor } from "@/components/ds/charts";
import { Icon } from "@/components/ds/Icon";
import { Priority, StatusTag } from "@/components/admin/status";
import { brl, brlShort, dateBR, dateShort, daysBetween, num, pct, TODAY } from "@/lib/format";
import { conflictText, findConflicts } from "@/lib/schedule";
import { buildSalesSummary, type SummaryFront } from "@/lib/sales-summary";

export default function DashboardPage() {
  const { event, user } = useAdmin();
  const where = { eventId: EVENT_ID };
  const sp = useCollection(db.speakers, where);
  const so = useCollection(db.sponsors, where);
  const sc = useCollection(db.sponsorCategories, where);
  const sales = useCollection(db.ticketSales, where);
  const tcat = useCollection(db.ticketCategories, where);
  const booths = useCollection(db.booths, where);
  const tasks = useCollection(db.tasks, where);
  const sess = useCollection(db.sessions, where);
  const talks = useCollection(db.talks, where);
  const stages = useCollection(db.stages, where);
  const loading = sp.loading || so.loading || sales.loading || booths.loading || tasks.loading;

  const m = useMemo(() => {
    const ok = sales.items.filter((s) => s.status === "aprovado" && s.source !== "festa"); // a festa tem meta própria, em Vendas
    const tickets = ok.reduce((a, s) => a + paidQty(s), 0); // cortesias ficam fora da meta
    const courtesies = ok.reduce((a, s) => a + freeQty(s), 0);
    const ticketRev = ok.reduce((a, s) => a + s.amount, 0);
    const boothSold = booths.items.filter((b) => b.status === "vendido");
    // evolução semanal acumulada
    const weeks: string[] = [];
    const cum: number[] = [];
    let acc = 0;
    for (let d = new Date("2026-09-01"); d.toISOString().slice(0, 10) <= TODAY; d.setDate(d.getDate() + 7)) {
      const from = d.toISOString().slice(0, 10);
      const to = new Date(d.getTime() + 6 * 86400000).toISOString().slice(0, 10);
      acc += ok.filter((s) => s.date >= from && s.date <= to).reduce((a, s) => a + s.quantity, 0);
      weeks.push(dateShort(from));
      cum.push(acc);
    }
    const SP_FLOW = [["pre-cadastro", "Cadastro recebido"], ["em-analise", "Em análise"], ["convidado", "Convidado"], ["em-negociacao", "Em negociação"], ["confirmado", "Confirmado"]] as const;
    return {
      tickets, courtesies, ticketRev, boothSold,
      weeks, cum,
      byCat: [...ok.flatMap((s) => productLines(s, tcat.items)).reduce((m, l) => m.set(l.name, (m.get(l.name) ?? 0) + l.quantity), new Map<string, number>())]
        .sort((a, b) => b[1] - a[1]).map(([label, value], i) => ({ label, value, color: seriesColor(i) })),
      bySpeaker: SP_FLOW.map(([k, label], i) => ({ label, value: sp.items.filter((s) => s.status === k).length, color: seriesColor(i) })),
      byBooth: (["vendido", "reservado", "disponivel"] as const).map((st, i) => ({ label: st === "disponivel" ? "Disponíveis" : st === "vendido" ? "Vendidos" : "Reservados", value: booths.items.filter((b) => b.status === st).length, sub: brlShort(booths.items.filter((b) => b.status === st).reduce((a, b) => a + b.price, 0)), color: seriesColor(i) })),
      byCota: sc.items.map((c) => ({ label: c.name, value: so.items.filter((s) => s.categoryId === c.id).length, sub: `${c.slots} cotas` })),
    };
  }, [sales.items, so.items, booths.items, sp.items, tcat.items, sc.items]);

  const pending = tasks.items.filter((t) => t.status !== "concluido" && t.status !== "cancelado");
  const late = pending.filter((t) => t.due < TODAY);
  const conflicts = findConflicts(sess.items, talks.items);
  const next = [...sess.items].filter((s) => s.date === "2027-03-04").sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6);
  const days = event ? daysBetween(TODAY, event.startDate) : 0;
  /** Mesmas contas da tela de Vendas: só pedidos aprovados; cortesia é ingresso de valor zero. */
  const summary = useMemo(() => buildSalesSummary(sales.items, tcat.items), [sales.items, tcat.items]);
  const freeOf = (f: SummaryFront) => f.products.reduce((a, p) => a + p.free, 0);
  /** Big number de meta: porcentagem, barra e quanto foi vendido do valor da meta. Sem meta, avisa onde cadastrar. */
  const goalKpi = (label: string, revenue: number, goal = 0) => (goal
    ? { label, value: pct((revenue / goal) * 100), hint: <>{brlShort(revenue)} de {brlShort(goal)}<Progress value={(revenue / goal) * 100} label={label} /></> }
    : { label, value: "—", hint: "Sem meta cadastrada em Edições do evento" });
  const ev = summary.evento, party = summary.festa;

  return (
    <>
      <PageHeader big title={`Olá, ${user?.name.split(" ")[0] ?? ""}`}
        description={event ? <>Faltam <b>{days} dias</b> para o {event.name} · {dateBR(event.startDate)} e {dateBR(event.endDate)} · {event.venue}</> : "Carregando…"}
        actions={<><Button variant="primary" href="/programacao" icon="calendar-blank">Abrir programação</Button></>} />

      {conflicts.length > 0 && (
        <Alert tone="critical" title={`${conflicts.length} ${conflicts.length === 1 ? "conflito" : "conflitos"} na programação`}
          action={<Button size="sm" variant="secondary" href="/programacao">Resolver</Button>}>
          {conflicts.slice(0, 2).map((c, i) => <p key={i}>{conflictText(c, talks.items, sp.items, stages.items)}</p>)}
        </Alert>
      )}

      <div className="row-g" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
        <h2 className="ds-text-backoffice-heading-sm">Vendas de ingressos · Evento</h2>
        <Button size="sm" variant="tertiary" href="/vendas" iconRight="arrow-right">Ver vendas</Button>
      </div>
      <KpiPanel loading={loading} label="Vendas do evento" items={[
        { label: "Ingressos pagos", value: num(ev.paid), hint: `${num(freeOf(ev))} cortesias · ${num(ev.coupons)} com cupom` },
        { label: "Receita bruta", value: brlShort(ev.revenue), hint: `ticket médio ${brl(ev.avgTicket)}`, tip: "Valor bruto dos pedidos aprovados na Sympla, antes da taxa." },
        goalKpi("Meta total", ev.revenue, event?.revenueGoal),
        goalKpi("Meta da pré-venda", ev.revenue, event?.presaleRevenueGoal),
      ]} />
      <h2 className="ds-text-backoffice-heading-sm">Vendas de ingressos · Festa de 10 anos</h2>
      <KpiPanel loading={loading} label="Vendas da festa" items={[
        { label: "Ingressos pagos", value: num(party.paid), hint: `${num(freeOf(party))} cortesias` },
        { label: "Ingressos com cupom", value: num(party.coupons), hint: `${num(party.paid + freeOf(party))} ingressos emitidos no total` },
        { label: "Receita bruta", value: brlShort(party.revenue), hint: `ticket médio ${brl(party.avgTicket)}` },
        goalKpi("Meta da festa", party.revenue, event?.partyRevenueGoal),
      ]} />
      <KpiPanel loading={loading} label="Conteúdo e operação" items={[
        { label: "Camarotes vendidos", value: `${num(m.boothSold.length)} de ${num(booths.items.length)}`, hint: brlShort(m.boothSold.reduce((a, b) => a + b.price, 0)) + " em camarotes" },
        { label: "Palestrantes", value: num(sp.items.length), hint: `${sp.items.filter((s) => s.status === "confirmado").length} confirmados` },
        { label: "Patrocinadores", value: num(so.items.length), hint: `${so.items.filter((s) => s.published).length} publicados no site` },
        { label: "Tarefas pendentes", value: num(pending.length), hint: late.length ? `${late.length} atrasadas` : "Nenhuma atrasada" },
        { label: "Tarefas concluídas", value: num(tasks.items.filter((t) => t.status === "concluido").length), hint: "Nesta edição" },
      ]} />

      <div className="grid-2-1">
        <Panel title="Evolução de vendas" description="Ingressos aprovados, acumulado por semana">
          <LineChart label="Ingressos acumulados por semana" labels={m.weeks} area series={[{ name: "Ingressos acumulados", values: m.cum }]} format={(v) => num(Math.round(v))} />
        </Panel>
        <Panel title="Vendas por produto" description="Ingressos aprovados">
          <HBars items={m.byCat} format={num} />
        </Panel>
      </div>

      <div className="grid-2">
        <Panel title="Palestrantes por status" description="Funil de curadoria da edição" actions={<Button size="sm" variant="tertiary" href="/palestrantes" iconRight="arrow-right">Ver palestrantes</Button>}>
          <HBars items={m.bySpeaker} format={(v) => `${v}`} />
        </Panel>
        <Panel title="Camarotes" description="Situação das 8 cotas (quantidade · valor)" actions={<Button size="sm" variant="tertiary" href="/camarotes" iconRight="arrow-right">Ver mapa</Button>}>
          <HBars items={m.byBooth} format={(v) => `${v}`} />
        </Panel>
      </div>

      <div className="grid-2">
        <Panel title="Próximas palestras" description="Dia 1 · 04/03/2027" actions={<Button size="sm" variant="tertiary" href="/programacao" iconRight="arrow-right">Ver grade</Button>}>
          <div className="agenda">
            {next.map((s) => {
              const t = talks.items.find((x) => x.id === s.talkId);
              const names = t?.speakers.map((x) => sp.items.find((p) => p.id === x.speakerId)?.name).filter(Boolean).join(", ");
              return (
                <div className="agenda__i" key={s.id}>
                  <span className="agenda__t ds-text-backoffice-label-md">{s.start}<br /><span className="muted ds-text-backoffice-body-sm">{s.end}</span></span>
                  <span className="agenda__tx"><span className="ellipsis">{t?.title}</span><span className="ds-text-backoffice-body-sm muted ellipsis">{stages.items.find((x) => x.id === s.stageId)?.name} · {names || "Sem palestrante"}</span></span>
                  <StatusTag status={s.status} />
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel title="Patrocinadores por cota" description="Patrocinadores cadastrados em cada cota" actions={<Button size="sm" variant="tertiary" href="/patrocinadores" iconRight="arrow-right">Ver todos</Button>}>
          <HBars items={m.byCota} format={(v) => `${v}`} />
        </Panel>
      </div>

      <Panel title="Tarefas com prazo próximo" actions={<Button size="sm" variant="tertiary" href="/tarefas" iconRight="arrow-right">Abrir tarefas</Button>}>
        <div className="agenda">
          {[...pending].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5).map((t) => (
            <Link href="/tarefas" className="agenda__i" key={t.id} style={{ textDecoration: "none" }}>
              <span className={`agenda__t ds-text-backoffice-label-md ${t.due < TODAY ? "" : ""}`} style={t.due <= TODAY ? { color: "var(--color-critical-text)" } : undefined}>{dateShort(t.due)}</span>
              <span className="agenda__tx"><span className="ellipsis">{t.title}</span><span className="ds-text-backoffice-body-sm muted">{t.owner} · {t.module}</span></span>
              <span className="row-g"><Priority p={t.priority} />{t.due < TODAY && <Tag tone="critical" icon="clock">Atrasada</Tag>}</span>
            </Link>
          ))}
        </div>
      </Panel>
      <p className="ds-text-backoffice-body-sm muted row-g"><Icon name="info" size={16} />Indicadores calculados a partir dos registros da edição. Receita de ingressos: {brl(m.ticketRev)}.</p>
    </>
  );
}
