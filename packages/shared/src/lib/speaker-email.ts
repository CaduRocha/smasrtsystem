/**
 * Regras dos e-mails para o palestrante. A tela e o servidor usam as mesmas,
 * para o botão nunca prometer algo que o envio recusa.
 *
 *  1. Kit de divulgação: liberado quando o status é "confirmado" (o link público passa a abrir).
 *  2. Cupons: liberado quando, além de confirmado, há pelo menos um cupom ativo na Sympla.
 *     Se outro cupom ficar ativo depois do envio, volta a pedir envio.
 */
import type { Speaker } from "./data/types";
import { speakerSlug } from "./coupons";
import { adminUrl } from "./urls";

export type SpeakerEmailKind = "kit" | "cupons";
export const EMAIL_LABEL: Record<SpeakerEmailKind, string> = { kit: "Kit de divulgação", cupons: "Cupons de desconto" };
export const EMAIL_SUBJECT: Record<SpeakerEmailKind, string> = {
  kit: "Seu kit de divulgação do SmartSummit 2027",
  cupons: "Seus cupons do SmartSummit 2027",
};

export const speakerLink = (s: Pick<Speaker, "name">) => adminUrl(`/palestrante/${speakerSlug(s.name)}`);
export const activeCoupons = (s: Pick<Speaker, "coupons">) =>
  (["free", "friends"] as const).flatMap((kind) => {
    const c = s.coupons?.[kind];
    return c?.status === "ativo" ? [{ kind, ...c }] : [];
  });

/**
 * bloqueado = falta algo (ver `falta`); pronto = pode enviar; desatualizado = já enviado, mas há cupom novo;
 * enviado = nada a fazer.
 */
export type EmailState = { state: "bloqueado" | "pronto" | "desatualizado" | "enviado"; falta?: string };

export function emailState(s: Pick<Speaker, "status" | "email" | "coupons" | "emails">, kind: SpeakerEmailKind): EmailState {
  if (s.status !== "confirmado") return { state: "bloqueado", falta: "Mude o status para Confirmado." };
  if (!/^\S+@\S+\.\S+$/.test(s.email)) return { state: "bloqueado", falta: "Cadastre um e-mail válido." };
  const codes = activeCoupons(s).map((c) => c.code);
  if (kind === "cupons" && !codes.length) return { state: "bloqueado", falta: "Gere um cupom abaixo, crie na Sympla e clique em “Já criei na Sympla”." };
  const sent = s.emails?.[kind];
  if (!sent) return { state: "pronto" };
  if (kind === "cupons" && codes.some((c) => !sent.codes?.includes(c))) return { state: "desatualizado" };
  return { state: "enviado" };
}

/** O que ainda falta enviar, para os avisos na lista e no Kanban. */
export const pendingEmails = (s: Pick<Speaker, "status" | "email" | "coupons" | "emails">) =>
  (["kit", "cupons"] as const).filter((k) => ["pronto", "desatualizado"].includes(emailState(s, k).state));
