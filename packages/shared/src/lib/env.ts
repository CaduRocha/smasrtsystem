/**
 * Ambiente da publicação (variável NEXT_PUBLIC_APP_ENV em cada projeto/ambiente da Vercel):
 *   producao     → smartsummit.com.br / admin.smartsummit.com.br
 *   homologacao  → hml.smartsummit.com.br / admin-hml.smartsummit.com.br (banco de homologação)
 *   local        → localhost (padrão)
 * Fora de produção o site não é indexado e o backoffice mostra o selo "Homologação".
 */
export type AppEnv = "producao" | "homologacao" | "local";
const raw = process.env.NEXT_PUBLIC_APP_ENV;
export const APP_ENV: AppEnv = raw === "producao" || raw === "homologacao" ? raw : "local";
export const IS_HML = APP_ENV === "homologacao";
