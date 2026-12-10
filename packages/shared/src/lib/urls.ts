/**
 * Endereços dos dois apps (configurados por variável de ambiente em cada projeto na Vercel):
 *   NEXT_PUBLIC_SITE_URL  = https://smartsummit.com.br        (site público, domínio principal)
 *   NEXT_PUBLIC_ADMIN_URL = https://admin.smartsummit.com.br  (backoffice, endereço próprio)
 * NEXT_PUBLIC_HASH_ROUTES=1 só na versão de página única do protótipo (rotas viram #nome).
 */
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://smartsummit.com.br").replace(/\/$/, "");
const ADMIN = (process.env.NEXT_PUBLIC_ADMIN_URL ?? "https://admin.smartsummit.com.br").replace(/\/$/, "");
const HASH = process.env.NEXT_PUBLIC_HASH_ROUTES === "1";

const join = (base: string, path: string) => {
  if (!HASH) return base + (path.startsWith("/") ? path : `/${path}`);
  const name = path.replace(/^\/+|\/+$/g, "").replace(/\//g, "-");
  return `${base}#${name || "inicio"}`;
};

/** Link para uma página do site público, a partir do backoffice. */
export const siteUrl = (path = "/") => join(SITE, path);
/** Link para uma página do backoffice, a partir do site público. */
export const adminUrl = (path = "/") => join(ADMIN, path);
