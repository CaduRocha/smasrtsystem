import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Pedidos do evento na Sympla (API pública v1.6.0, https://developers.sympla.com.br/api-doc/).
 * O token (SYMPLA_TOKEN) fica só no servidor; a tela de Vendas chama esta rota e grava os pedidos
 * pelo próprio login (mesmas regras de acesso da importação por planilha).
 *
 * GET /api/sympla/orders?ref=3645571  (ref = número do evento no link da Sympla)
 * Devolve um pedido por linha, já no formato do sistema; o nome do produto e o preço de cada ingresso vêm dos participantes.
 */
const API = "https://api.sympla.com.br/public/v1.6.0";

type Page<T> = { data: T[]; pagination?: { next_cursor?: string } };
type SymplaEvent = { id: string; reference_id: number; name: string; url: string };
type SymplaOrder = {
  id: string; order_date: string; order_status: string; discount_code?: string | null;
  order_total_sale_price?: number | null; buyer_first_name?: string; buyer_last_name?: string; buyer_email?: string;
};
type SymplaParticipant = { order_id: string; ticket_name?: string | null; ticket_sale_price?: number | null };

export type SymplaSale = {
  orderCode: string; buyerName: string; email: string; ticketName: string; quantity: number;
  amount: number; date: string; status: "aprovado" | "pendente" | "cancelado"; coupon?: string;
  items: { name: string; price: number; quantity: number }[];
};

async function get<T>(path: string, token: string): Promise<T> {
  const r = await fetch(API + path, { headers: { s_token: token, accept: "application/json" }, cache: "no-store" });
  if (!r.ok) {
    const body = await r.text().catch(() => "");
    throw new Error(r.status === 401 || r.status === 403 ? "Token da Sympla inválido ou sem permissão." : `Sympla respondeu ${r.status}${body ? `: ${body.slice(0, 200)}` : ""}`);
  }
  return r.json() as Promise<T>;
}

/** Percorre todas as páginas (paginação por cursor da v1.6.0). */
async function all<T>(path: string, token: string): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < 100; i++) {
    const sep = path.includes("?") ? "&" : "?";
    const p = await get<Page<T>>(`${path}${cursor ? `${sep}cursor=${encodeURIComponent(cursor)}` : ""}`, token);
    out.push(...(p.data ?? []));
    cursor = p.pagination?.next_cursor;
    if (!cursor || !p.data?.length) break;
  }
  return out;
}

/** A documentação não lista os valores; cobre os códigos curtos (A, P, C, R…) e os nomes por extenso. */
function statusOf(s: string): SymplaSale["status"] {
  const v = (s ?? "").trim().toUpperCase();
  if (v === "A" || v.startsWith("APPROV") || v.startsWith("APROV")) return "aprovado";
  if (["C", "R", "D", "E", "X", "NA"].includes(v) || /CANCEL|REFUND|REEMB|ESTORN|DENIED|NEGAD|EXPIR|REVERS|CHARGEBACK/.test(v)) return "cancelado";
  return "pendente";
}

export async function GET(req: NextRequest) {
  const token = process.env.SYMPLA_TOKEN;
  if (!token) return NextResponse.json({ error: "Integração não configurada: falta a variável SYMPLA_TOKEN no servidor." }, { status: 501 });

  // só a equipe logada com acesso a Vendas de ingressos
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anon) {
    const jar = await cookies();
    const sb = createServerClient(url, anon, { cookies: { getAll: () => jar.getAll(), setAll: () => {} } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return NextResponse.json({ error: "Faça login" }, { status: 401 });
    const { data: allowed } = await sb.rpc("can", { module: "ingressos", action: "ver" });
    if (!allowed) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  } else if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Supabase não configurado" }, { status: 501 });
  }

  const ref = Number(req.nextUrl.searchParams.get("ref"));
  if (!ref) return NextResponse.json({ error: "Informe o link da Sympla do evento (em Eventos)." }, { status: 400 });

  try {
    const events = await all<SymplaEvent>("/events?published=all&sort=desc&timezone=America/Sao_Paulo&page_size=200", token);
    const ev = events.find((e) => e.reference_id === ref);
    if (!ev) return NextResponse.json({ error: `Evento ${ref} não encontrado na conta da Sympla deste token.` }, { status: 404 });

    const base = `/events/${ev.id}`;
    const [orders, parts] = await Promise.all([
      all<SymplaOrder>(`${base}/orders?cancelled_filter=include&timezone=America/Sao_Paulo&page_size=200&sort=asc`, token),
      all<SymplaParticipant>(`${base}/participants?cancelled_filter=include&timezone=America/Sao_Paulo&page_size=500&sort=asc`, token),
    ]);

    // ingressos de cada pedido, agrupados por produto e preço
    const byOrder = new Map<string, Map<string, SymplaSale["items"][number]>>();
    for (const p of parts) {
      const m = byOrder.get(p.order_id) ?? new Map<string, SymplaSale["items"][number]>();
      const name = (p.ticket_name ?? "").trim(), price = Number(p.ticket_sale_price) || 0;
      const item = m.get(`${name}|${price}`) ?? { name, price, quantity: 0 };
      item.quantity++;
      m.set(`${name}|${price}`, item);
      byOrder.set(p.order_id, m);
    }

    const sales: SymplaSale[] = orders.map((o) => {
      const items = [...(byOrder.get(o.id)?.values() ?? [])].sort((a, b) => a.name.localeCompare(b.name) || a.price - b.price);
      const quantity = items.reduce((a, i) => a + i.quantity, 0);
      const ticketName = [...items].sort((a, b) => b.quantity - a.quantity)[0]?.name ?? "";
      return {
        orderCode: o.id,
        buyerName: [o.buyer_first_name, o.buyer_last_name].filter(Boolean).join(" ").trim(),
        email: (o.buyer_email ?? "").trim().toLowerCase(),
        ticketName, quantity: Math.max(1, quantity), items,
        amount: Number(o.order_total_sale_price) || 0,
        date: String(o.order_date ?? "").slice(0, 10),
        status: statusOf(o.order_status),
        coupon: o.discount_code?.trim() || undefined,
      };
    });

    return NextResponse.json({ event: { id: ev.id, name: ev.name, url: ev.url }, sales, syncedAt: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message || "Falha ao falar com a Sympla" }, { status: 502 });
  }
}
