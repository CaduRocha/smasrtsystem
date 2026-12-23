import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { runSalesReport, type ScheduleRow } from "@/lib/sales-report-job";

// sincronizar os dois eventos da Sympla e enviar pode passar dos 10 s padrão
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const todaySP = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

/**
 * Resumo de vendas diário.
 * - Agendador (pg_cron no Supabase, 06:30 de Brasília): Authorization: Bearer CRON_SECRET. Roda toda agenda ligada,
 *   uma vez por dia (se já rodou hoje, pula).
 * - "Testar agora" na tela de Vendas: com o login, roda a agenda da edição de quem chamou, mesmo desligada.
 */
export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return fail("Supabase não configurado (falta a chave de serviço).", 501);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const cols = "event_id, enabled, recipients, event_label, note, last_auto_at";

  const secret = process.env.CRON_SECRET;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  let schedules: (ScheduleRow & { last_auto_at: string | null })[];
  let manual = false;
  if (bearer) {
    if (!secret || bearer !== secret) return fail("Não autorizado.", 401);
    const { data, error } = await admin.from("sales_report_schedules").select(cols).eq("enabled", true);
    if (error) return fail(`sales_report_schedules: ${error.message}`, 500);
    // pg_net pode repetir a chamada: cada agenda envia no máximo uma vez por dia
    // (o teste manual não conta: só last_auto_at, gravado pelo agendador)
    schedules = (data ?? []).filter((s) => !s.last_auto_at || new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(s.last_auto_at)) !== todaySP());
  } else {
    const jar = await cookies();
    const sb = createServerClient(url, anon, { cookies: { getAll: () => jar.getAll(), setAll: () => {} } });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return fail("Faça login.", 401);
    const { data: allowed } = await sb.rpc("can", { module: "ingressos", action: "editar" });
    if (!allowed) return fail("Seu perfil não pode alterar o envio automático.", 403);
    const { data: eventId } = await sb.rpc("current_event_id");
    const { data } = await admin.from("sales_report_schedules").select(cols).eq("event_id", eventId).maybeSingle();
    if (!data) return fail("Salve a agenda antes de testar.", 400);
    schedules = [data];
    manual = true;
  }

  const results = [];
  for (const s of schedules) {
    let r: { ok: boolean; status: string };
    try {
      r = await runSalesReport(admin, s);
    } catch (e) {
      r = { ok: false, status: (e as Error).message || "Falha inesperada." };
    }
    const status = `${r.ok ? "" : "Erro: "}${r.status}${manual ? " (teste manual)" : ""}`;
    await admin.from("sales_report_schedules").update({ last_run_at: new Date().toISOString(), last_status: status, ...(manual ? {} : { last_auto_at: new Date().toISOString() }) }).eq("event_id", s.event_id);
    results.push({ eventId: s.event_id, ...r });
  }
  if (manual && !results[0].ok) return fail(results[0].status, 502);
  return NextResponse.json({ ok: true, ran: results.length, results });
}
