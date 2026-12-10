import type { Coupon } from "./data/types";

/**
 * Cupons Sympla do palestrante (PRD 7.6).
 * O sistema gera código e regras; a equipe cria o cupom no painel da Sympla (a API pública da Sympla
 * não cria cupons) e marca como "ativo". Códigos: só letras, números e hífen, até 20 caracteres.
 */
export const COUPON_RULES = {
  free: { discount: 100, maxUses: 1, label: "Cortesia do palestrante", help: "Entrada gratuita, nominal, 1 uso." },
  friends: { discount: 15, maxUses: 0, label: "Cupom para os amigos", help: "Desconto para o palestrante divulgar. Sem limite de usos." },
} as const;

const base = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z ]/g, "").trim().split(/\s+/);
/** Sufixo estável a partir do nome (o mesmo palestrante sempre gera o mesmo código no protótipo). */
const tag = (s: string, len = 2) => {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").padStart(len, "X").slice(-len);
};
const clean = (c: string) => c.replace(/[^A-Z0-9-]/g, "").slice(0, 20);

export const freeCode = (name: string, salt = "") => clean(`VIP-${base(name)[0].slice(0, 8)}${tag(name + salt, 3)}`);
export const friendsCode = (name: string, salt = "") => {
  const p = base(name);
  return clean(`${p[0].slice(0, 8)}${(p[p.length - 1] ?? "")[0] ?? ""}${salt ? tag(name + salt, 2) : ""}SS27`);
};
export const freeCoupon = (name: string, status: Coupon["status"] = "gerado", salt = ""): Coupon =>
  ({ code: freeCode(name, salt), discount: COUPON_RULES.free.discount, maxUses: COUPON_RULES.free.maxUses, status });
export const friendsCoupon = (name: string, status: Coupon["status"] = "gerado", salt = ""): Coupon =>
  ({ code: friendsCode(name, salt), discount: COUPON_RULES.friends.discount, maxUses: COUPON_RULES.friends.maxUses, status });
export const isCouponCode = (c: string) => /^[A-Z0-9-]{4,20}$/.test(c);

/** Endereço público do palestrante: /palestrante/<slug>. */
export const speakerSlug = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
