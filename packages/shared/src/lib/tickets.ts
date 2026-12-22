/**
 * Contas de ingressos. "Vendido" é o ingresso pago (valor acima de zero); "cortesia" é o de valor zero.
 * Um pedido pode misturar os dois, por isso a conta é feita por item (produto e preço).
 */
import type { TicketCategory, TicketItem, TicketSale } from "./data/types";

type Sale = Pick<TicketSale, "amount" | "quantity" | "items">;

/**
 * Itens do pedido. Sem os itens da Sympla (planilha, registro antigo) ou se a quantidade não bater,
 * o pedido vale como um item só, com o nome de `fallback`.
 */
export function ticketLines(s: Sale, fallback: string): (TicketItem & { free: number; revenue: number })[] {
  const items = s.items?.length && s.items.reduce((a, i) => a + i.quantity, 0) === s.quantity
    ? s.items : [{ name: fallback, price: s.amount / (s.quantity || 1), quantity: s.quantity }];
  const gross = items.reduce((a, i) => a + i.price * i.quantity, 0);
  return items.map((i) => ({
    ...i,
    name: i.name || fallback,
    // pedido de valor zero é todo cortesia; num pedido pago, só o item de preço zero (se a Sympla informou algum preço)
    free: s.amount === 0 || (gross > 0 && i.price === 0) ? i.quantity : 0,
    revenue: s.amount * (gross > 0 ? (i.price * i.quantity) / gross : i.quantity / (s.quantity || 1)),
  }));
}

export const freeQty = (s: Sale) => ticketLines(s, "").reduce((a, l) => a + l.free, 0);
export const paidQty = (s: Sale) => s.quantity - freeQty(s);

/** Nome comparável: sem acento, caixa ou espaços extras. */
export const normName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Itens do pedido pelo nome do produto, que é a categoria do ingresso. O cadastro de categorias só
 * complementa: guarda a lotação e dá nome a pedidos antigos, sem os itens da Sympla.
 */
export function productLines(s: Sale & Pick<TicketSale, "categoryId">, categories: Pick<TicketCategory, "id" | "name">[]) {
  return ticketLines(s, categories.find((c) => c.id === s.categoryId)?.name ?? "—")
    .map((l) => ({ ...l, name: categories.find((c) => normName(c.name) === normName(l.name))?.name ?? l.name }));
}
