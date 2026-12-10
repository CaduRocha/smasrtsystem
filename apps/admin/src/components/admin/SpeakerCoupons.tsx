"use client";
import type { Coupon, Speaker } from "@/lib/data/types";
import { Button, Segmented, Tag } from "@/components/ds/primitives";
import { Select, TextField } from "@/components/ds/fields";
import { Icon } from "@/components/ds/Icon";
import { COUPON_RULES, freeCoupon, friendsCoupon, isCouponCode, speakerSlug } from "@/lib/coupons";
import { siteUrl } from "@/lib/urls";

type Kind = "free" | "friends";
export const publicUrl = (s: Pick<Speaker, "name">) => siteUrl(`/palestrante/${speakerSlug(s.name)}`);
export const copyText = (t: string) => navigator.clipboard?.writeText(t).catch(() => undefined);
const stamp = () => new Date().toISOString().slice(0, 16).replace("T", " ");
export const newCoupon = (kind: Kind, name: string, salt = ""): Coupon => ({ ...(kind === "free" ? freeCoupon(name, "gerado", salt) : friendsCoupon(name, "gerado", salt)), at: stamp() });

/** Cupom no formulário do palestrante: gerar, ajustar código/desconto e marcar quando estiver ativo na Sympla. */
export function CouponField({ kind, name, value, onChange, error, onCopy }: {
  kind: Kind; name: string; value?: Coupon; onChange: (c?: Coupon) => void; error?: string; onCopy: (msg: string) => void;
}) {
  const r = COUPON_RULES[kind];
  return (
    <div className="repeat coupon">
      <div className="repeat__h">
        <span className="row-g" style={{ gap: "var(--space-200)" }}>
          <Icon name={kind === "free" ? "ticket" : "tag"} />
          <span className="ds-text-backoffice-label-md">{r.label}</span>
          {value && <Tag tone={value.status === "ativo" ? "success" : "caution"}>{value.status === "ativo" ? "Ativo na Sympla" : "Cadastrar na Sympla"}</Tag>}
        </span>
        {value && <Button size="sm" variant="tertiary" icon="arrows-clockwise" disabled={!name.trim()} onClick={() => onChange(newCoupon(kind, name, String(Date.now())))}>Gerar outro</Button>}
      </div>
      <span className="ds-text-backoffice-body-sm muted">{r.help}{kind === "free" ? " Uso exclusivo do palestrante: não aparece no link público." : " Aparece no link público para ele copiar e divulgar."}</span>
      {!value
        ? <div><Button icon="sparkle" disabled={!name.trim()} onClick={() => onChange(newCoupon(kind, name))}>Gerar cupom</Button></div>
        : <div className="fgrid">
          <TextField label="Código" value={value.code} error={error} onChange={(v) => onChange({ ...value, code: v.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20), status: "gerado" })}
            help="Letras, números e hífen" suffix={<button type="button" className="ib" aria-label="Copiar código" title="Copiar código" onClick={() => { copyText(value.code); onCopy(`Cupom ${value.code} copiado.`); }}><Icon name="copy" size={16} /></button>} />
          {kind === "friends"
            ? <Select label="Desconto" value={String(value.discount)} onChange={(v) => onChange({ ...value, discount: Number(v), status: "gerado" })} options={[10, 15, 20, 25, 30].map((n) => ({ value: String(n), label: `${n}% no ingresso` }))} />
            : <TextField label="Desconto" value="100% · 1 ingresso" readOnly />}
          <TextField label="Limite de usos" value={kind === "free" ? "1" : String(value.maxUses)} readOnly={kind === "free"}
            onChange={kind === "friends" ? (v) => onChange({ ...value, maxUses: Number(v.replace(/\D/g, "")) || 0 }) : undefined} inputMode="numeric" help={kind === "friends" ? "Deixe 0 para sem limite" : undefined} />
          <div className="s3"><Segmented label={`Situação do ${r.label.toLowerCase()} na Sympla`} value={value.status} onChange={(v) => onChange({ ...value, status: v })}
            items={[{ value: "gerado", label: "Gerado, falta cadastrar na Sympla" }, { value: "ativo", label: "Já cadastrado na Sympla" }]} /></div>
        </div>}
    </div>
  );
}
export const couponError = (c?: Coupon) => (c && !isCouponCode(c.code) ? "Use de 4 a 20 caracteres: letras, números ou hífen." : undefined);

/** Linha de leitura (drawer "Ver cadastro"). */
export function CouponLine({ kind, value, onGenerate, onCopy }: { kind: Kind; value?: Coupon; onGenerate?: () => void; onCopy: (msg: string) => void }) {
  const r = COUPON_RULES[kind];
  return (
    <div className="file">
      <span className="avatar"><Icon name={kind === "free" ? "ticket" : "tag"} size={16} /></span>
      <span className="file__tx">
        <span>{r.label} {value && <span className="code">{value.code}</span>}</span>
        <span className="ds-text-backoffice-body-sm muted">{value ? `${value.discount}% · ${value.maxUses ? `${value.maxUses} uso${value.maxUses > 1 ? "s" : ""}` : "sem limite de usos"} · ${value.status === "ativo" ? "ativo na Sympla" : "falta cadastrar na Sympla"}` : "Ainda não gerado"}</span>
      </span>
      {value
        ? <button type="button" className="ib" aria-label={`Copiar ${value.code}`} title="Copiar código" onClick={() => { copyText(value.code); onCopy(`Cupom ${value.code} copiado.`); }}><Icon name="copy" /></button>
        : onGenerate && <Button size="sm" icon="sparkle" onClick={onGenerate}>Gerar</Button>}
    </div>
  );
}
