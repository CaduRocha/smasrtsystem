/** Resumo de vendas da Sympla enviado por e-mail: uma frente para o evento e outra para a festa. */
import type { TicketCategory, TicketSale } from "@/lib/data/types";
import { paidQty, productLines } from "@/lib/tickets";

export type SummaryProduct = { name: string; price: number; paid: number; free: number; revenue: number };
export type SummaryFront = {
  /** Ingressos pagos, sem cortesias. */
  paid: number;
  revenue: number;
  /** Receita por ingresso pago. */
  avgTicket: number;
  /** Ingressos emitidos com cupom (pedidos aprovados). */
  coupons: number;
  products: SummaryProduct[];
};
export type SalesSummary = { evento: SummaryFront; festa: SummaryFront };

const sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);

/** Só pedidos aprovados entram, como nos indicadores da tela de Vendas. */
export function buildSalesSummary(sales: TicketSale[], cats: Pick<TicketCategory, "id" | "name">[]): SalesSummary {
  const front = (source: "evento" | "festa"): SummaryFront => {
    const ok = sales.filter((s) => s.status === "aprovado" && (s.source ?? "evento") === source);
    const lines = ok.flatMap((s) => productLines(s, cats));
    const paid = sum(ok, paidQty), revenue = sum(ok, (s) => s.amount);
    const products = [...new Set(lines.map((l) => l.name))].map((name) => {
      const own = lines.filter((l) => l.name === name);
      return {
        name,
        price: Math.max(0, ...own.filter((l) => !l.free).map((l) => l.price)),
        paid: sum(own, (l) => l.quantity - l.free), free: sum(own, (l) => l.free), revenue: sum(own, (l) => l.revenue),
      };
    }).sort((a, b) => b.paid + b.free - (a.paid + a.free));
    return { paid, revenue, avgTicket: paid ? revenue / paid : 0, coupons: sum(ok.filter((s) => s.coupon), (s) => s.quantity), products };
  };
  return { evento: front("evento"), festa: front("festa") };
}
