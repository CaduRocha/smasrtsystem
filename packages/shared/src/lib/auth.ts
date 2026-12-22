/**
 * Login do backoffice (PRD 4.1).
 * - Protótipo (sem Supabase): confere o e-mail na lista de usuários e a senha de demonstração.
 * - Supabase: Supabase Auth (e-mail e senha), recuperação de senha e convite, ligados ao perfil
 *   (tabela profiles) pelo e-mail.
 */
import { db, IS_MOCK, DEMO_USER_ID } from "./data";
import type { AppUser } from "./data/types";
import { getSupabase } from "./data/supabase/client";

export const DEMO_PASSWORD = "smart2027";
const MOCK_KEY = "ss27-mock-session";

export type SignInResult = { ok: true } | { ok: false; error: string };

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const generic = "E-mail ou senha incorretos.";
  if (IS_MOCK) {
    const u = (await db.users.list()).find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    if (!u || password !== DEMO_PASSWORD) return { ok: false, error: generic };
    if (u.status === "inativo") return { ok: false, error: "Seu acesso está desativado. Fale com o administrador da edição." };
    try { sessionStorage.setItem(MOCK_KEY, u.id); } catch { /* sem storage */ }
    return { ok: true };
  }
  const sb = getSupabase();
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    if (/rate|too many/i.test(error.message)) return { ok: false, error: "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo." };
    if (/not confirmed/i.test(error.message)) return { ok: false, error: "Seu e-mail ainda não foi confirmado. Use o link do e-mail de convite ou peça ao administrador para confirmar seu acesso." };
    return { ok: false, error: generic };
  }
  const me = await currentUser();
  if (!me || me.status !== "ativo") {
    await sb.auth.signOut();
    return { ok: false, error: me?.status === "inativo" ? "Seu acesso está desativado. Fale com o administrador da edição." : "Seu e-mail ainda não tem acesso ao backoffice. Fale com o administrador da edição." };
  }
  await sb.rpc("touch_last_access");
  return { ok: true };
}

export async function signOut() {
  if (IS_MOCK) { try { sessionStorage.removeItem(MOCK_KEY); } catch { /* */ } return; }
  await getSupabase().auth.signOut();
}

/** Usuário (perfil) logado. No protótipo, a usuária de demonstração. */
export async function currentUser(): Promise<AppUser | null> {
  if (IS_MOCK) {
    let id: string | null = null;
    try { id = sessionStorage.getItem(MOCK_KEY); } catch { /* */ }
    return (await db.users.get(id ?? DEMO_USER_ID)) ?? null;
  }
  const sb = getSupabase();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: row } = await sb.from("profiles").select("id").eq("auth_user_id", data.user.id).maybeSingle();
  return row ? (await db.users.get((row as { id: string }).id)) ?? null : null;
}

/** "Esqueci minha senha": o link volta para /login?reset=1, onde a pessoa cria a nova senha. */
export async function requestPasswordReset(email: string) {
  if (IS_MOCK) return;
  await getSupabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/login?reset=1` });
}

/**
 * Volta de link de e-mail (recuperação de senha ou convite). Retorna "new-password" quando a pessoa
 * precisa definir a senha, ou "expired" quando o link não vale mais.
 *
 * Os e-mails trazem ?token_hash=…: ele só é validado quando a pessoa salva a senha (ver
 * setNewPassword), para filtros de e-mail que abrem os links não gastarem o uso único.
 */
export async function handleAuthRedirect(): Promise<"new-password" | "expired" | null> {
  if (IS_MOCK || typeof window === "undefined") return null;
  const sb = getSupabase();
  const url = new URL(window.location.href);
  const hash = new URLSearchParams(url.hash.slice(1));
  const code = url.searchParams.get("code");
  if (url.searchParams.has("token_hash")) return "new-password";
  if (hash.get("error_code") || url.searchParams.get("error_code")) {
    history.replaceState(null, "", url.pathname);
    return "expired";
  }
  if (hash.get("access_token") && hash.get("refresh_token")) {
    await sb.auth.setSession({ access_token: hash.get("access_token")!, refresh_token: hash.get("refresh_token")! });
    history.replaceState(null, "", url.pathname);
    return hash.get("type") === "invite" || hash.get("type") === "recovery" ? "new-password" : null;
  }
  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    history.replaceState(null, "", url.pathname);
    if (!error) return "new-password";
    // a biblioteca pode ter trocado o código sozinha ao iniciar: se há sessão e o link é de redefinição, segue
    if (url.searchParams.has("reset") && (await sb.auth.getSession()).data.session) return "new-password";
  }
  return null;
}

export async function setNewPassword(password: string): Promise<SignInResult> {
  if (IS_MOCK) return { ok: true };
  const sb = getSupabase();
  const url = new URL(window.location.href);
  const token_hash = url.searchParams.get("token_hash");
  if (token_hash) {
    const type = url.searchParams.get("type") === "recovery" ? "recovery" : "invite";
    const { error: otp } = await sb.auth.verifyOtp({ token_hash, type });
    if (otp) return { ok: false, error: "Este link expirou ou já foi usado. Volte ao login e use “Esqueci minha senha”." };
    history.replaceState(null, "", url.pathname); // validado: não repetir se a senha for recusada
  }
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { ok: false, error: "Não deu para salvar a senha. Use pelo menos 8 caracteres e tente de novo." };
  await sb.rpc("touch_last_access");
  return { ok: true };
}
