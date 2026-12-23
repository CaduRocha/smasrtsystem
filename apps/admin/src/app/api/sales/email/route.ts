import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SALES_EMAIL_SUBJECT, salesEmail } from "@/lib/sales-email-html";
import type { SalesSummary, SummaryFront } from "@/lib/sales-summary";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const front = (v: unknown): SummaryFront => {
  const f = (v ?? {}) as Partial<SummaryFront>;
  return {
    paid: n(f.paid), revenue: n(f.revenue), avgTicket: n(f.avgTicket), coupons: n(f.coupons),
    products: (Array.isArray(f.products) ? f.products.slice(0, 60) : []).map((p) => ({ name: s(p?.name, 120), price: n(p?.price), paid: n(p?.paid), free: n(p?.free), revenue: n(p?.revenue) })),
  };
};

/** Envia o resumo de vendas da Sympla (Resend). Os números vêm da tela de Vendas, já sincronizada. */
export async function POST(req: NextRequest) {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return fail("Envio não configurado: cadastre RESEND_API_KEY e EMAIL_FROM no servidor.", 501);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let replyTo: string | undefined;
  if (url && anon) {
    const jar = await cookies();
    const sb = createServerClient(url, anon, { cookies: { getAll: () => jar.getAll(), setAll: () => {} } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return fail("Faça login.", 401);
    const { data: allowed } = await sb.rpc("can", { module: "ingressos", action: "ver" });
    if (!allowed) return fail("Seu perfil não pode ver as vendas de ingressos.", 403);
    replyTo = user.email ?? undefined;
  } else if (process.env.NODE_ENV === "production") {
    return fail("Supabase não configurado.", 501);
  }

  const body = (await req.json().catch(() => ({}))) as { to?: unknown; syncedAt?: unknown; eventLabel?: unknown; note?: unknown; attachments?: unknown; goals?: { total?: unknown; presale?: unknown }; summary?: Partial<SalesSummary> };
  const to = [...new Set((Array.isArray(body.to) ? body.to : []).map((x) => s(x, 200).trim().toLowerCase()).filter(Boolean))];
  if (!to.length) return fail("Informe o destinatário.", 400);
  if (to.length > 10) return fail("No máximo 10 destinatários por envio.", 400);
  const bad = to.find((x) => !EMAIL.test(x));
  if (bad) return fail(`E-mail inválido: ${bad}`, 400);
  const files = (Array.isArray(body.attachments) ? body.attachments : []).slice(0, 10)
    .map((a: { filename?: unknown; content?: unknown }) => ({ filename: s(a?.filename, 150).replace(/[\\/]/g, "_").trim(), content: s(a?.content, 5_000_000) }))
    .filter((a) => a.filename && a.content);
  if (files.reduce((t, a) => t + a.content.length, 0) > 4_200_000) return fail("Os anexos passam de 3 MB no total.", 413);
  if (!body.summary) return fail("Resumo ausente.", 400);

  const syncedAt = s(body.syncedAt, 40) || new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const { html, text } = salesEmail({ summary: { evento: front(body.summary.evento), festa: front(body.summary.festa) }, syncedAt, eventLabel: s(body.eventLabel, 60).trim(), note: s(body.note, 1000).trim() || undefined, goals: { total: n(body.goals?.total), presale: n(body.goals?.presale) } });

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, ...(replyTo ? { reply_to: replyTo } : {}), subject: SALES_EMAIL_SUBJECT(syncedAt), html, text, ...(files.length ? { attachments: files } : {}) }),
  }).catch(() => null);
  if (!res?.ok) {
    const detail = res ? ((await res.json().catch(() => null)) as { message?: string } | null)?.message : "sem resposta do Resend";
    return fail(res?.status === 429 ? "Limite de envio do Resend atingido. Tente mais tarde." : `O e-mail não saiu: ${detail ?? res?.status}`, 502);
  }
  return NextResponse.json({ ok: true, to });
}
