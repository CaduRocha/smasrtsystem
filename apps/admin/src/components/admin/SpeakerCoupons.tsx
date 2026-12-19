"use client";
import { useState } from "react";
import type { Coupon, Speaker } from "@/lib/data/types";
import { Button, Tag } from "@/components/ds/primitives";
import { Select, TextField } from "@/components/ds/fields";
import { Icon } from "@/components/ds/Icon";
import { COUPON_PREFIX, COUPON_RULES, DISCOUNT_OPTIONS, DISCOUNT_RANGE, freeCoupon, friendsCoupon, isCouponCode, speakerSlug } from "@/lib/coupons";
import { adminUrl } from "@/lib/urls";

type Kind = "free" | "friends";
/** Link público do palestrante: servido pelo próprio admin, sem login. */
export const publicUrl = (s: Pick<Speaker, "name">) => adminUrl(`/palestrante/${speakerSlug(s.name)}`);
export const copyText = (t: string) => navigator.clipboard?.writeText(t).catch(() => undefined);
const stamp = () => new Date().toISOString().slice(0, 16).replace("T", " ");
const brStamp = (at?: string) => (at ? `${at.slice(8, 10)}/${at.slice(5, 7)}/${at.slice(0, 4)}` : "");
export const newCoupon = (kind: Kind, name: string, salt = ""): Coupon => ({ ...(kind === "free" ? freeCoupon(name, "gerado", salt) : friendsCoupon(name, "gerado", salt)), at: stamp() });

/** Código válido (com PAL-) e desconto dentro da faixa. Códigos antigos sem PAL- só passam se já estiverem ativos na Sympla. */
export const couponError = (c?: Coupon) => {
  if (!c) return undefined;
  if (!isCouponCode(c.code) && !(c.status === "ativo" && /^[A-Z0-9-]{4,20}$/.test(c.code))) return `O código começa com ${COUPON_PREFIX} e tem de 2 a 16 letras, números ou hífen depois do prefixo.`;
  if (c.discount !== 100 && (c.discount < DISCOUNT_RANGE.min || c.discount > DISCOUNT_RANGE.max)) return `O desconto vai de ${DISCOUNT_RANGE.min}% a ${DISCOUNT_RANGE.max}%.`;
  return undefined;
};

/**
 * Cupom Sympla do palestrante em um cartão só, com o fluxo inteiro:
 * 1. Gerar → 2. Copiar e criar na Sympla (com as regras na tela) → 3. "Já criei na Sympla".
 * Usado no "Ver cadastro" (grava na hora) e no formulário de edição (grava ao salvar).
 */
export function CouponCard({ kind, name, value, onChange, onCopy, error, readOnly }: {
  kind: Kind; name: string; value?: Coupon; onChange: (c: Coupon) => void; onCopy: (msg: string) => void; error?: string; readOnly?: boolean;
}) {
  const r = COUPON_RULES[kind];
  const [custom, setCustom] = useState(false);
  const free = kind === "free";
  const copy = (c: Coupon) => { copyText(c.code); onCopy(`Cupom ${c.code} copiado.`); };

  if (!value) {
    return (
      <div className="cpn cpn--empty">
        <span className="cpn__ic"><Icon name={free ? "ticket" : "tag"} /></span>
        <div className="cpn__tx">
          <b className="ds-text-backoffice-label-md">{r.label}</b>
          <span className="ds-text-backoffice-body-sm muted">{r.help}</span>
        </div>
        {!readOnly && <Button variant="primary" size="sm" icon="sparkle" disabled={!name.trim()} onClick={() => onChange(newCoupon(kind, name))}>Gerar cupom</Button>}
      </div>
    );
  }

  const active = value.status === "ativo";
  const legacy = !value.code.startsWith(COUPON_PREFIX);
  const uses = free ? "1 uso" : value.maxUses ? `até ${value.maxUses} usos` : "sem limite de usos";
  // mudar código ou desconto de um cupom já criado: volta para "falta criar na Sympla"
  const change = (patch: Partial<Coupon>) => onChange({ ...value, ...patch, status: "gerado" });

  return (
    <div className={`cpn ${active ? "is-active" : ""}`}>
      <div className="cpn__h">
        <span className="cpn__ic"><Icon name={free ? "ticket" : "tag"} /></span>
        <b className="ds-text-backoffice-label-md grow">{r.label}</b>
        {active ? <Tag tone="success">Ativo na Sympla</Tag> : <Tag tone="caution">Falta criar na Sympla</Tag>}
      </div>

      <div className="cpn__code">
        <span className="code">{value.code}</span>
        <Button size="sm" variant="tertiary" icon="copy" onClick={() => copy(value)}>Copiar</Button>
      </div>

      <dl className="cpn__rules ds-text-backoffice-body-sm">
        <div><dt>Desconto</dt><dd>{free ? "100% (ingresso gratuito)" : `${value.discount}%`}</dd></div>
        <div><dt>Usos</dt><dd>{uses}</dd></div>
        <div><dt>Vale para</dt><dd>{free ? "ingresso de palestrante (área do palestrante, sem acesso VIP)" : "todos os ingressos à venda"}</dd></div>
      </dl>

      {legacy && <span className="ds-text-backoffice-body-sm cpn__warn"><Icon name="warning-circle" size={16} />Código no formato antigo, sem {COUPON_PREFIX}. Gere um novo quando puder.</span>}
      {error && <span className="ds-text-backoffice-body-sm cpn__err"><Icon name="warning-circle" size={16} />{error}</span>}

      {!readOnly && !active && (
        <ol className="cpn__steps ds-text-backoffice-body-sm">
          <li>Copie o código acima.</li>
          <li>Na Sympla, abra o evento › <b>Cupons de desconto</b> › <b>Criar cupom</b> e preencha com as regras acima.</li>
          <li>Volte aqui e clique em <b>Já criei na Sympla</b>.</li>
        </ol>
      )}

      {!readOnly && (
        <div className="cpn__acts">
          {active
            ? <span className="ds-text-backoffice-body-sm muted grow">{value.at ? `Cupom criado em ${brStamp(value.at)}.` : "Cupom criado na Sympla."}{!free && " Já aparece no link público do palestrante."}</span>
            : <Button variant="primary" icon="check" onClick={() => onChange({ ...value, status: "ativo", at: stamp() })}>Já criei na Sympla</Button>}
          {!free && (
            <Select label="Desconto" hideLabel size="sm" value={String(value.discount)} onChange={(v) => change({ discount: Number(v) })}
              options={DISCOUNT_OPTIONS.map((n) => ({ value: String(n), label: `${n}% de desconto` }))} />
          )}
          <Button size="sm" variant="tertiary" icon="pencil-simple" onClick={() => setCustom((o) => !o)} aria-expanded={custom}>{custom ? "Fechar" : "Personalizar"}</Button>
          {active && <Button size="sm" variant="tertiary" onClick={() => onChange({ ...value, status: "gerado" })}>Desfazer</Button>}
        </div>
      )}

      {!readOnly && custom && (
        <div className="cpn__custom fgrid fgrid--2">
          <TextField label="Código" prefix={COUPON_PREFIX} value={value.code.startsWith(COUPON_PREFIX) ? value.code.slice(COUPON_PREFIX.length) : value.code}
            onChange={(v) => change({ code: COUPON_PREFIX + v.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20 - COUPON_PREFIX.length) })}
            help="Letras, números e hífen. O prefixo PAL- é fixo." />
          {free
            ? <div className="cpn__regen"><Button icon="arrows-clockwise" disabled={!name.trim()} onClick={() => onChange(newCoupon(kind, name, String(Date.now())))}>Gerar outro código</Button></div>
            : <TextField label="Limite de usos" value={String(value.maxUses)} inputMode="numeric" help="0 = sem limite"
              onChange={(v) => change({ maxUses: Number(v.replace(/\D/g, "")) || 0 })} />}
          {active && <span className="s2 ds-text-backoffice-body-sm muted">Mudar o código, o desconto ou o limite volta o cupom para “Falta criar na Sympla”: atualize na Sympla e marque de novo.</span>}
        </div>
      )}
    </div>
  );
}
