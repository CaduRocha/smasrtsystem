import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

/**
 * Exclui um usuário do backoffice: o perfil (tabela profiles) e o login no Supabase Auth,
 * para o mesmo e-mail poder ser convidado de novo. Exige a permissão usuarios/excluir; o RLS
 * limita a consulta à edição de quem chama. A chave de serviço fica só no servidor.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return NextResponse.json({ error: "Supabase não configurado." }, { status: 501 });
  const jar = await cookies();
  const sb = createServerClient(url, anon, { cookies: { getAll: () => jar.getAll(), setAll: () => {} } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Faça login." }, { status: 401 });
  const { data: allowed } = await sb.rpc("can", { module: "usuarios", action: "excluir" });
  if (!allowed) return NextResponse.json({ error: "Seu perfil não pode excluir usuários." }, { status: 403 });

  const { id } = await params;
  const { data: target } = await sb.from("profiles").select("id, auth_user_id").eq("id", id).maybeSingle();
  if (!target) return NextResponse.json({ error: "Usuário não encontrado nesta edição." }, { status: 404 });
  if (target.auth_user_id === user.id) return NextResponse.json({ error: "Você não pode excluir o próprio usuário." }, { status: 400 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  // o login sai primeiro: se falhar, o perfil continua na lista e dá para tentar de novo
  if (target.auth_user_id) {
    const { error } = await admin.auth.admin.deleteUser(target.auth_user_id);
    if (error && error.status !== 404) return NextResponse.json({ error: `Não deu para apagar o login: ${error.message}` }, { status: 500 });
  }
  const { error } = await admin.from("profiles").delete().eq("id", target.id);
  if (error) return NextResponse.json({ error: `Não deu para apagar o perfil: ${error.message}` }, { status: 500 });
  return NextResponse.json({ ok: true });
}
