import type { Coupon } from "./data/types";

/**
 * Cupons Sympla do palestrante (PRD 7.6).
 * O sistema gera código e regras; a equipe cria o cupom no painel da Sympla (a API pública da Sympla
 * não cria cupons) e marca como "ativo".
 * Códigos: sempre com o prefixo PAL-, só letras, números e hífen, até 20 caracteres.
 * A cortesia vale só para o ingresso de palestrante (área própria do palestrante, sem acesso à área VIP).
 */
export const COUPON_PREFIX = "PAL-";
export const DISCOUNT_RANGE = { min: 5, max: 50, step: 5 } as const;
export const DISCOUNT_OPTIONS = Array.from({ length: (DISCOUNT_RANGE.max - DISCOUNT_RANGE.min) / DISCOUNT_RANGE.step + 1 }, (_, i) => DISCOUNT_RANGE.min + i * DISCOUNT_RANGE.step);
export const COUPON_RULES = {
  free: {
    discount: 100, maxUses: 1, label: "Cortesia do palestrante",
    help: "Ingresso gratuito para o próprio palestrante, 1 uso. Dá acesso à área do palestrante, não à área VIP. Não aparece no link público.",
  },
  friends: {
    discount: 15, maxUses: 0, label: "Cupom para os amigos",
    help: `Desconto de ${DISCOUNT_RANGE.min}% a ${DISCOUNT_RANGE.max}% para o palestrante divulgar. Aparece no link público dele.`,
  },
} as const;

const base = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z ]/g, "").trim().split(/\s+/);
/** Sufixo estável a partir do nome (o mesmo palestrante sempre gera o mesmo código no protótipo). */
const tag = (s: string, len = 2) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").padStart(len, "X").slice(-len);
};
const clean = (c: string) => c.replace(/[^A-Z0-9-]/g, "").slice(0, 20);

/** Cortesia: PAL-NOME-XXX (sufixo difícil de adivinhar, porque é um ingresso gratuito). */
export const freeCode = (name: string, salt = "") => clean(`${COUPON_PREFIX}${base(name)[0].slice(0, 8)}-${tag(name + salt, 3)}`);
/** Amigos: PAL-NOMEINICIAL27 (fácil de lembrar e divulgar). */
export const friendsCode = (name: string, salt = "") => {
  const p = base(name);
  return clean(`${COUPON_PREFIX}${p[0].slice(0, 8)}${(p[p.length - 1] ?? "")[0] ?? ""}${salt ? tag(name + salt, 2) : ""}27`);
};
export const freeCoupon = (name: string, status: Coupon["status"] = "gerado", salt = ""): Coupon =>
  ({ code: freeCode(name, salt), discount: COUPON_RULES.free.discount, maxUses: COUPON_RULES.free.maxUses, status });
export const friendsCoupon = (name: string, status: Coupon["status"] = "gerado", salt = ""): Coupon =>
  ({ code: friendsCode(name, salt), discount: COUPON_RULES.friends.discount, maxUses: COUPON_RULES.friends.maxUses, status });
/** PAL- + 2 a 16 letras, números ou hífen. */
export const isCouponCode = (c: string) => c.startsWith(COUPON_PREFIX) && /^[A-Z0-9-]{6,20}$/.test(c);

/** Endereço público do palestrante: /palestrante/<slug>. */
export const speakerSlug = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
