import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

import { SymplaNotFound, fetchSymplaSales } from "@/lib/sympla";

export type { SymplaSale } from "@/lib/sympla";

/**
 * Pedidos do evento na Sympla (a busca está em lib/sympla.ts).
 * O token (SYMPLA_TOKEN) fica só no servidor; a tela de Vendas chama esta rota e grava os pedidos
 * pelo próprio login (mesmas regras de acesso da importação por planilha).
 *
 * GET /api/sympla/orders?ref=3645571  (ref = número do evento no link da Sympla)
 * Devolve um pedido por linha, já no formato do sistema; o nome do produto e o preço de cada ingresso vêm dos participantes.
 */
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
    const { event, sales } = await fetchSymplaSales(ref, token);
    return NextResponse.json({ event, sales, syncedAt: new Date().toISOString() });
  } catch (e) {
    if (e instanceof SymplaNotFound) return NextResponse.json({ error: e.message }, { status: 404 });
    return NextResponse.json({ error: (e as Error).message || "Falha ao falar com a Sympla" }, { status: 502 });
  }
}
