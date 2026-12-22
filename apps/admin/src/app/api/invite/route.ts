import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

/**
 * Convite de usuário do backoffice (PRD 4: novos acessos só por convite).
 * Confere que quem chama está logado e pode criar usuários; depois envia o e-mail de convite
 * do Supabase Auth com a chave de serviço (só no servidor). O link volta para /login, onde a
 * pessoa cria a senha. O perfil (tabela profiles) é ligado pelo e-mail (trigger no banco).
 */
export async function POST(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return NextResponse.json({ error: "Supabase não configurado" }, { status: 501 });
  const jar = await cookies();
  const sb = createServerClient(url, anon, { cookies: { getAll: () => jar.getAll(), setAll: () => {} } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login" }, { status: 401 });
  const { data: allowed } = await sb.rpc("can", { module: "usuarios", action: "criar" });
  if (!allowed) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const { email } = (await req.json()) as { email?: string };
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "E-mail inválido" }, { status: 400 });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const redirectTo = `${process.env.NEXT_PUBLIC_ADMIN_URL ?? req.nextUrl.origin}/login`;
  const { error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (error) {
    const msg = /already been registered|already exists/i.test(error.message) ? "Essa pessoa já aceitou o convite. Peça para usar “Esqueci minha senha” na tela de login."
      : error.status === 429 ? "Limite de envio de e-mails atingido. Tente de novo mais tarde."
      : `O convite não saiu: ${error.message}`;
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
