/**
 * Endereços:
 *   site oficial (WordPress)  = https://www.smartsummit.com.br (fixo: o site em Next saiu do projeto)
 *   NEXT_PUBLIC_ADMIN_URL     = https://admin.smartsummit.com.br (backoffice e páginas públicas do palestrante)
 * NEXT_PUBLIC_HASH_ROUTES=1 só na versão de página única do protótipo (rotas viram #nome).
 */
const SITE = "https://www.smartsummit.com.br";
const ADMIN = (process.env.NEXT_PUBLIC_ADMIN_URL ?? "https://admin.smartsummit.com.br").replace(/\/$/, "");
const HASH = process.env.NEXT_PUBLIC_HASH_ROUTES === "1";

const join = (base: string, path: string) => {
  if (!HASH) return base + (path.startsWith("/") ? path : `/${path}`);
  const name = path.replace(/^\/+|\/+$/g, "").replace(/\//g, "-");
  return `${base}#${name || "inicio"}`;
};

/** Link para o site oficial do evento (WordPress). */
export const siteUrl = (path = "/") => SITE + (path.startsWith("/") ? path : `/${path}`);
/** Link para uma página do admin: painel ou páginas públicas (/seja-palestrante, /palestrante/[nome]). */
export const adminUrl = (path = "/") => join(ADMIN, path);
