/**
 * Cliente Supabase compartilhado.
 * - Navegador: @supabase/ssr (sessão em cookies, para o middleware do backoffice ler o login).
 * - Servidor (páginas do site): cliente simples com a chave pública (anon), sem sessão.
 */
import { createBrowserClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SUPABASE_ENABLED = !!(URL && KEY);

let browser: SupabaseClient | null = null;
let server: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient {
  if (!SUPABASE_ENABLED) throw new Error("Supabase não configurado: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  if (typeof window !== "undefined") return (browser ??= createBrowserClient(URL, KEY));
  return (server ??= createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } }));
}
