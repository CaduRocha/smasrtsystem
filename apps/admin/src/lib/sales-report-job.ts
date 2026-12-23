/**
 * Envio diário do resumo de vendas (agendado no Supabase, ver supabase/producao/02_resumo_diario.sql).
 * Faz no servidor o mesmo que a tela de Vendas: sincroniza os dois eventos da Sympla, grava o que mudou,
 * monta o resumo e envia para os destinatários da agenda. Usa a chave de serviço: não há usuário logado.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { TicketSale } from "@/lib/data/types";
import { normName } from "@/lib/tickets";
import { fetchSymplaSales, symplaRef } from "@/lib/sympla";
import { buildSalesSummary } from "@/lib/sales-summary";
import { SALES_EMAIL_SUBJECT, salesEmail } from "@/lib/sales-email-html";
import { parseRecipients, sendResend } from "@/lib/resend";

type Source = "evento" | "festa";
const SOURCE_LABEL: Record<Source, string> = { evento: "Evento", festa: "Festa de 10 anos" };
const AUTHOR = "Envio automático";

export type ScheduleRow = {
  event_id: string; enabled: boolean; recipients: string[]; event_label: string; note: string;
};
type SaleRow = {
  order_code: string; source: Source | null; buyer_name: string; email: string; category_id: string | null; quantity: number;
  amount: number | string; date: string; status: TicketSale["status"]; coupon: string | null; items: TicketSale["items"] | null;
};

/** Data e hora de Brasília: "22/12/2026" e "06:30". */
function nowSP() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.day}/${p.month}/${p.year}`, iso: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Todas as vendas da edição (o Supabase devolve até 1.000 linhas por consulta). */
async function allSales(db: SupabaseClient, eventId: string): Promise<SaleRow[]> {
  const out: SaleRow[] = [];
  for (let at = 0; ; at += 1000) {
    const { data, error } = await db.from("ticket_sales").select("order_code, source, buyer_name, email, category_id, quantity, amount, date, status, coupon, items").eq("event_id", eventId).range(at, at + 999);
    if (error) throw new Error(`ticket_sales: ${error.message}`);
    out.push(...((data ?? []) as SaleRow[]));
    if (!data || data.length < 1000) return out;
  }
}

/** Sincroniza os dois eventos da Sympla. Um com erro não impede o outro; devolve os erros. */
async function syncSympla(db: SupabaseClient, event: { id: string; sympla_url: string; party_sympla_url: string }, token: string) {
  const { data: cats } = await db.from("ticket_categories").select("id, name").eq("event_id", event.id);
  const catOf = (name: string) => (cats ?? []).find((c) => normName(c.name) === normName(name))?.id ?? null;
  const current = new Map((await allSales(db, event.id)).map((s) => [s.order_code.toLowerCase(), s]));
  const errors: string[] = [];
  const refs = ([["evento", symplaRef(event.sympla_url)], ["festa", symplaRef(event.party_sympla_url)]] as const).filter(([, r]) => r);
  for (const [source, ref] of refs) {
    try {
      const { sales } = await fetchSymplaSales(Number(ref), token);
      const now = nowSP();
      const changed = sales.map((o) => ({ ...o, categoryId: catOf(o.ticketName), date: o.date || now.iso })).filter((o) => {
        const c = current.get(o.orderCode.toLowerCase());
        return !c || (c.source ?? "evento") !== source || c.buyer_name !== o.buyerName || c.email !== o.email || c.category_id !== o.categoryId || c.quantity !== o.quantity
          || Number(c.amount) !== o.amount || c.date !== o.date || c.status !== o.status || (c.coupon ?? "") !== (o.coupon ?? "") || JSON.stringify(c.items ?? []) !== JSON.stringify(o.items);
      });
      if (!changed.length) continue;
      const created = changed.filter((o) => !current.has(o.orderCode.toLowerCase())).length;
      const { data: log, error: e1 } = await db.from("ticket_imports").insert({
        event_id: event.id, file_name: `Sincronização API Sympla · ${SOURCE_LABEL[source]} (automática)`, user_name: AUTHOR,
        row_count: sales.length, created, updated: changed.length - created, duplicates: 0, errors: 0,
      }).select("id").single();
      if (e1) throw new Error(`ticket_imports: ${e1.message}`);
      const rows = changed.map((o) => ({
        event_id: event.id, source, order_code: o.orderCode, buyer_name: o.buyerName, email: o.email, category_id: o.categoryId,
        quantity: o.quantity, amount: o.amount, date: o.date, status: o.status, coupon: o.coupon ?? null, items: o.items, import_id: log.id,
      }));
      for (let at = 0; at < rows.length; at += 500) {
        const { error } = await db.from("ticket_sales").upsert(rows.slice(at, at + 500), { onConflict: "event_id,order_code" });
        if (error) throw new Error(`ticket_sales: ${error.message}`);
      }
    } catch (e) {
      errors.push(`${SOURCE_LABEL[source]}: ${(e as Error).message}`);
    }
  }
  return errors;
}

/** Roda a agenda de uma edição. Devolve o texto gravado como "último resultado". */
export async function runSalesReport(db: SupabaseClient, schedule: ScheduleRow): Promise<{ ok: boolean; status: string }> {
  const token = process.env.SYMPLA_TOKEN;
  if (!token) return { ok: false, status: "Falta a variável SYMPLA_TOKEN no servidor." };
  const rcpt = parseRecipients(schedule.recipients);
  if ("error" in rcpt) return { ok: false, status: rcpt.error };

  const { data: event, error } = await db.from("events").select("id, sympla_url, party_sympla_url, revenue_goal, presale_revenue_goal").eq("id", schedule.event_id).maybeSingle();
  if (error || !event) return { ok: false, status: `Edição não encontrada${error ? `: ${error.message}` : ""}.` };

  const syncErrors = await syncSympla(db, event, token);
  const { data: cats } = await db.from("ticket_categories").select("id, name").eq("event_id", event.id);
  const sales = (await allSales(db, event.id)).map((s) => ({
    orderCode: s.order_code, source: s.source ?? "evento", categoryId: s.category_id, quantity: s.quantity, amount: Number(s.amount),
    status: s.status, coupon: s.coupon ?? undefined, items: s.items ?? undefined,
  })) as TicketSale[];

  const now = nowSP();
  const syncedAt = `${now.date} às ${now.time}`;
  const { html, text } = salesEmail({
    summary: buildSalesSummary(sales, cats ?? []), syncedAt, eventLabel: schedule.event_label.trim(), note: schedule.note.trim() || undefined,
    goals: { total: Number(event.revenue_goal) || 0, presale: Number(event.presale_revenue_goal) || 0 },
  });
  const sent = await sendResend({ to: rcpt.to, subject: SALES_EMAIL_SUBJECT(syncedAt), html, text });
  if (sent) return { ok: false, status: sent.error };
  return {
    ok: true,
    status: `Enviado para ${rcpt.to.join(", ")}.${syncErrors.length ? ` Sincronização com falha (dados do último sucesso): ${syncErrors.join(" · ")}` : ""}`,
  };
}
