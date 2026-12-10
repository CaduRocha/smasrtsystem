"use client";
import { useCallback, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { cx, useDismiss } from "./primitives";

type Base = { label: string; optional?: boolean; help?: ReactNode; error?: string; className?: string };

function FieldWrap({ id, label, optional, help, error, className, children, foot }: Base & { id: string; children: ReactNode; foot?: ReactNode }) {
  return (
    <div className={cx("field", error && "is-error", className)}>
      <div className="field__label">
        <label className="ds-text-backoffice-label-md" htmlFor={id} id={`${id}-l`}>{label}</label>
        {optional && <span className="muted">(opcional)</span>}
      </div>
      {children}
      {foot ?? (
        <div className="field__help ds-text-backoffice-body-sm">
          {error ? (<><Icon name="warning-circle" /><span>{error}</span></>) : help}
        </div>
      )}
    </div>
  );
}

export function TextField({ label, optional, help, error, className, prefix, suffix, value, onChange, readOnly, icon, size, ...rest }: Base & {
  value: string | number; onChange?: (v: string) => void; prefix?: string; suffix?: ReactNode; readOnly?: boolean; icon?: IconName; size?: "sm";
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "prefix" | "size">) {
  const id = useId();
  return (
    <FieldWrap id={id} label={label} optional={optional} help={help} error={error} className={className}>
      <label className={cx("ctrl", size === "sm" && "ctrl--sm", readOnly && "is-ro")}>
        {icon && <Icon name={icon} size={16} className="muted" />}
        {prefix && <span className="affix">{prefix}</span>}
        <input id={id} value={value} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} aria-invalid={!!error || undefined} {...rest} />
        {suffix && <span className="affix">{suffix}</span>}
      </label>
    </FieldWrap>
  );
}

export function TextArea({ label, optional, help, error, className, value, onChange, max = 500, rows = 3, placeholder }: Base & {
  value: string; onChange: (v: string) => void; max?: number; rows?: number; placeholder?: string;
}) {
  const id = useId();
  const over = value.length > max;
  return (
    <FieldWrap
      id={id} label={label} optional={optional} error={error || (over ? `Passou ${value.length - max} caracteres do limite.` : undefined)} className={className}
      foot={
        <div className="field__foot">
          <div className="field__help ds-text-backoffice-body-sm">
            {error || over ? (<><Icon name="warning-circle" /><span>{error || `Passou ${value.length - max} caracteres do limite.`}</span></>) : help}
          </div>
          <span className="field__count ds-text-backoffice-body-sm">{value.length}/{max}</span>
        </div>
      }
    >
      <label className="ctrl ctrl--area">
        <textarea id={id} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      </label>
    </FieldWrap>
  );
}

export type Option<V extends string = string> = { value: V; label: string; hint?: string; disabled?: boolean };

/** Select do DS: botão .ctrl.select + .pop.listbox; busca a partir de 8 opções. */
export function Select<V extends string>({ label, optional, help, error, className, value, onChange, options, placeholder = "Selecione", size, hideLabel, disabled }: Base & {
  value: V | ""; onChange: (v: V) => void; options: Option<V>[]; placeholder?: string; size?: "sm"; hideLabel?: boolean; disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(-1);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => { setOpen(false); setQ(""); }, []);
  useDismiss(open, close, ref);
  const filtered = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())), [options, q]);
  const current = options.find((o) => o.value === value);
  const choose = (v: V) => { onChange(v); close(); };
  const [rect, setRect] = useState<{ top: number; left: number; width: number; up: boolean } | null>(null);
  const place = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const up = window.innerHeight - r.bottom < 260 && r.top > 300;
    setRect({ top: up ? r.top - 4 : r.bottom + 4, left: r.left, width: Math.max(r.width, 200), up });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); place(); setOpen(true); setActive(Math.max(0, filtered.findIndex((o) => o.value === value))); return; }
    if (!open) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(filtered.length - 1, a + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    if (e.key === "Enter" && active >= 0 && filtered[active] && !filtered[active].disabled) { e.preventDefault(); choose(filtered[active].value); }
  };
  const btn = (
    <div className={cx(size === "sm" && !hideLabel ? "" : "", "select-wrap")} ref={ref} onKeyDown={onKey}>
      <button
        id={id} type="button" className={cx("ctrl select", size === "sm" && "ctrl--sm")} aria-haspopup="listbox" aria-expanded={open}
        aria-label={hideLabel ? label : undefined} aria-labelledby={hideLabel ? undefined : `${id}-l`} disabled={disabled} onClick={() => { place(); setOpen((o) => !o); }}
      >
        <span className={cx("val", !current && "is-ph")}>{current ? current.label : placeholder}</span>
        <Icon name="caret-down" size={16} />
      </button>
      {open && (
        <div className="pop listbox ds-text-backoffice-body-md" role="listbox"
          style={rect ? { position: "fixed", left: rect.left, width: rect.width, ...(rect.up ? { top: "auto", bottom: window.innerHeight - rect.top } : { top: rect.top }) } : undefined}>
          {options.length > 8 && (
            <div className="listbox__search">
              <label className="ctrl ctrl--sm">
                <Icon name="magnifying-glass" size={16} className="muted" />
                <span className="sr">Buscar</span>
                <input autoFocus placeholder="Buscar" value={q} onChange={(e) => { setQ(e.target.value); setActive(0); }} />
              </label>
            </div>
          )}
          {filtered.map((o, i) => (
            <button key={o.value} type="button" role="option" className="opt" aria-selected={o.value === value} data-active={i === active || undefined} disabled={o.disabled} onClick={() => choose(o.value)}>
              <span className="opt__tx">
                <span>{o.label}</span>
                {o.hint && <span className="ds-text-backoffice-body-sm muted">{o.hint}</span>}
              </span>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="pop__empty"><span>Nada encontrado.</span><span className="ds-text-backoffice-body-sm muted">Confira a grafia.</span></div>
          )}
        </div>
      )}
    </div>
  );
  if (hideLabel) return <div className={cx(size === "sm" && "sel-sm", className)}>{btn}</div>;
  return (
    <FieldWrap id={id} label={label} optional={optional} help={help} error={error} className={className}>
      {btn}
    </FieldWrap>
  );
}

/** Múltipla escolha com chips. Lacuna do DS: montado com Select + Tag. */
export function MultiSelect({ label, optional, help, error, className, values, onChange, options, placeholder = "Adicionar" }: Base & {
  values: string[]; onChange: (v: string[]) => void; options: Option[]; placeholder?: string;
}) {
  const free = options.filter((o) => !values.includes(o.value));
  return (
    <div className={cx("field", error && "is-error", className)}>
      <div className="field__label"><span className="ds-text-backoffice-label-md">{label}</span>{optional && <span className="muted">(opcional)</span>}</div>
      {values.length > 0 && (
        <div className="chips">
          {values.map((v) => {
            const o = options.find((x) => x.value === v);
            return (
              <span key={v} className="chip ds-text-backoffice-label-sm">
                {o?.label ?? v}
                <button type="button" aria-label={`Remover ${o?.label ?? v}`} onClick={() => onChange(values.filter((x) => x !== v))}><Icon name="x" size={16} /></button>
              </span>
            );
          })}
        </div>
      )}
      <Select label={label} hideLabel value="" placeholder={placeholder} options={free} onChange={(v) => onChange([...values, v])} />
      <div className="field__help ds-text-backoffice-body-sm">{error ? (<><Icon name="warning-circle" /><span>{error}</span></>) : help}</div>
    </div>
  );
}

const fold = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Limpa o nome digitado: sem "#" no começo, espaços simples, até `max` caracteres. */
export const cleanTag = (t: string, max = 30) => t.trim().replace(/^#+/, "").replace(/\s+/g, " ").slice(0, max).trim();

/**
 * Tags com busca e criação na hora (combobox). Digita: aparecem as tags que já existem;
 * se nenhuma bate, Enter (ou vírgula) cria a tag com o texto digitado e já usa.
 * Lacuna do DS: montado com .ctrl, .pop.listbox e .chip.
 */
export function TagInput({ label, optional, help, error, className, values, onChange, suggestions, onCreate, max = 30, placeholder = "Digite para buscar ou criar uma tag" }: Base & {
  values: string[]; onChange: (v: string[]) => void; suggestions: string[]; onCreate?: (tag: string) => void; max?: number; placeholder?: string;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [note, setNote] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);
  const typed = cleanTag(q, max);
  const free = useMemo(() => suggestions.filter((t) => !values.some((v) => fold(v) === fold(t))), [suggestions, values]);
  const found = useMemo(() => (typed ? free.filter((t) => fold(t).includes(fold(typed))) : free).slice(0, 8), [free, typed]);
  const exists = typed ? suggestions.find((t) => fold(t) === fold(typed)) : undefined;
  const already = typed ? values.find((v) => fold(v) === fold(typed)) : undefined;
  // Opções: tags que batem + "Criar" quando o texto não existe em lugar nenhum
  const opts: { tag: string; create: boolean }[] = [...found.map((t) => ({ tag: t, create: false })), ...(typed && !exists && !already ? [{ tag: typed, create: true }] : [])];
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const place = () => { const r = ref.current?.querySelector(".ctrl")?.getBoundingClientRect(); if (r) setRect({ top: r.bottom + 4, left: r.left, width: r.width }); };
  const add = (tag: string, created: boolean) => {
    const t = cleanTag(tag, max);
    if (!t) return;
    if (values.some((v) => fold(v) === fold(t))) { setNote(`“${t}” já está na lista.`); setQ(""); return; }
    onChange([...values, t]);
    if (created) onCreate?.(t);
    setNote(""); setQ(""); setActive(0);
    inputRef.current?.focus();
  };
  const commit = () => {
    const o = opts[active];
    if (o) return add(o.tag, o.create);
    if (already) { setNote(`“${already}” já está na lista.`); setQ(""); }
  };
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) { place(); setOpen(true); } setActive((a) => Math.min(opts.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter" || (e.key === "," && typed)) { if (typed || (open && opts[active])) { e.preventDefault(); commit(); } }
    else if (e.key === "Backspace" && !q && values.length) { onChange(values.slice(0, -1)); }
    else if (e.key === "Escape") { setOpen(false); }
  };
  const show = open && (opts.length > 0 || !!typed);
  return (
    <div className={cx("field", error && "is-error", className)} ref={ref}>
      <div className="field__label"><label className="ds-text-backoffice-label-md" htmlFor={id}>{label}</label>{optional && <span className="muted">(opcional)</span>}</div>
      {values.length > 0 && (
        <div className="chips">
          {values.map((v) => (
            <span key={v} className="chip ds-text-backoffice-label-sm">
              {v}
              <button type="button" aria-label={`Remover ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}><Icon name="x" size={16} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="select-wrap">
        <label className="ctrl">
          <Icon name="tag" size={16} className="muted" />
          <input id={id} ref={inputRef} role="combobox" aria-expanded={show} aria-controls={`${id}-lb`} aria-autocomplete="list" autoComplete="off"
            value={q} placeholder={placeholder} maxLength={max + 5}
            onChange={(e) => { setQ(e.target.value.replace(/,/g, "")); setActive(0); setNote(""); place(); setOpen(true); }}
            onFocus={() => { place(); setOpen(true); }} onKeyDown={onKey} />
        </label>
        {show && (
          <div id={`${id}-lb`} className="pop listbox ds-text-backoffice-body-md" role="listbox" style={rect ? { position: "fixed", top: rect.top, left: rect.left, width: rect.width } : undefined}>
            {opts.map((o, i) => (
              <button key={(o.create ? "+" : "") + o.tag} type="button" role="option" className="opt" aria-selected={i === active} data-active={i === active || undefined}
                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => add(o.tag, o.create)}>
                {o.create && <Icon name="plus" size={16} />}
                <span className="opt__tx"><span>{o.create ? <>Criar tag “<b>{o.tag}</b>”</> : o.tag}</span></span>
              </button>
            ))}
            {opts.length === 0 && already && <div className="pop__empty"><span>“{already}” já está na lista.</span></div>}
          </div>
        )}
      </div>
      <div className="field__help ds-text-backoffice-body-sm" aria-live="polite">{error ? (<><Icon name="warning-circle" /><span>{error}</span></>) : note || help}</div>
    </div>
  );
}

/** Upload ilustrativo (drop zone). Lacuna do DS: montado com tokens. */
export function UploadField({ label, help, accept, onFile, onPick, fileName, error }: { label: string; help?: string; accept?: string; onFile?: (name: string) => void; onPick?: (file: File) => void; fileName?: string; error?: string }) {
  const id = useId();
  const [drag, setDrag] = useState(false);
  return (
    <div className="field">
      <div className="field__label"><label className="ds-text-backoffice-label-md" htmlFor={id}>{label}</label></div>
      <label
        htmlFor={id} className={cx("drop", drag && "is-drag")}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) { onFile?.(f.name); onPick?.(f); } }}
      >
        <Icon name="upload-simple" />
        <span className="ds-text-backoffice-label-md">{fileName ? fileName : "Arraste o arquivo ou clique para escolher"}</span>
        {help && <span className="ds-text-backoffice-body-sm muted">{help}</span>}
        <input id={id} type="file" accept={accept} className="sr" onChange={(e) => { const f = e.target.files?.[0]; if (f) { onFile?.(f.name); onPick?.(f); } e.target.value = ""; }} />
      </label>
      {error && <div className="field__help ds-text-backoffice-body-sm" style={{ color: "var(--color-critical-text)" }}><Icon name="warning-circle" /><span>{error}</span></div>}
    </div>
  );
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="fpsec">
      <div className="fpsec__h">
        <h3 className="ds-text-backoffice-heading-md">{title}</h3>
        {description && <p className="ds-text-backoffice-body-sm muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}
