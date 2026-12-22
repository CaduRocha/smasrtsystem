import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Speaker } from "@/lib/data/types";
import { EMAIL_SUBJECT, activeCoupons, emailState, type SpeakerEmailKind } from "@/lib/speaker-email";
import { speakerEmail } from "@/lib/speaker-email-html";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * Envia um e-mail ao palestrante (Resend) e registra o envio em speakers.emails.
 * Tudo sai do banco: o navegador só diz qual palestrante e qual e-mail.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return fail("Supabase não configurado.", 501);
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return fail("Envio não configurado: cadastre RESEND_API_KEY e EMAIL_FROM no servidor.", 501);

  const jar = await cookies();
  const sb = createServerClient(url, anon, { cookies: { getAll: () => jar.getAll(), setAll: () => {} } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail("Faça login.", 401);
  const { data: allowed } = await sb.rpc("can", { module: "palestrantes", action: "editar" });
  if (!allowed) return fail("Seu perfil não pode enviar e-mails a palestrantes.", 403);

  const { kind } = (await req.json().catch(() => ({}))) as { kind?: SpeakerEmailKind };
  if (kind !== "kit" && kind !== "cupons") return fail("Tipo de e-mail inválido.", 400);
  const { data: row } = await sb.from("speakers").select("*").eq("id", (await params).id).maybeSingle();
  if (!row) return fail("Palestrante não encontrado.", 404);
  // sem a coluna, o envio sairia sem registro e a tela pediria para enviar de novo
  if (!("emails" in row)) return fail("Falta aplicar a migração dos e-mails no banco.", 501);

  const speaker = row as unknown as Speaker; // os campos usados aqui têm o mesmo nome no banco
  const check = emailState(speaker, kind);
  if (check.state === "bloqueado") return fail(check.falta!, 400);

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [speaker.email], reply_to: user.email, subject: EMAIL_SUBJECT[kind], ...speakerEmail(speaker, kind) }),
  }).catch(() => null);
  if (!res?.ok) {
    const detail = res ? ((await res.json().catch(() => null)) as { message?: string } | null)?.message : "sem resposta do Resend";
    return fail(res?.status === 429 ? "Limite de envio do Resend atingido. Tente mais tarde." : `O e-mail não saiu: ${detail ?? res?.status}`, 502);
  }

  const { data: me } = await sb.from("profiles").select("name").eq("auth_user_id", user.id).maybeSingle();
  const emails = {
    ...speaker.emails,
    [kind]: { at: new Date().toISOString(), by: (me as { name?: string } | null)?.name ?? user.email, to: speaker.email, ...(kind === "cupons" ? { codes: activeCoupons(speaker).map((c) => c.code) } : {}) },
  };
  const { error } = await sb.from("speakers").update({ emails }).eq("id", speaker.id);
  return NextResponse.json({ ok: true, emails, ...(error ? { warning: "O e-mail saiu, mas o registro do envio não foi salvo." } : {}) });
}
