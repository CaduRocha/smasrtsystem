"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { initials } from "@/lib/format";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

// ---------- Button ----------
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "tertiary" | "danger";
  size?: "md" | "sm";
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  href?: string;
};
export function Button({ variant = "secondary", size = "md", icon, iconRight, loading, className, children, href, ...rest }: BtnProps) {
  const cls = cx("btn", `btn--${variant}`, size === "sm" && "btn--sm", loading && "is-loading", "ds-text-backoffice-label-md", className);
  const inner = (
    <>
      {loading ? <Icon name="circle-notch" className="spin" /> : icon && <Icon name={icon} />}
      {children}
      {iconRight && !loading && <Icon name={iconRight} />}
    </>
  );
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return (
    <button type="button" className={cls} aria-busy={loading || undefined} {...rest}>
      {inner}
    </button>
  );
}

export function IconButton({ icon, label, pressed, className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; pressed?: boolean }) {
  return (
    <button type="button" className={cx("ib", className)} aria-label={label} title={label} aria-pressed={pressed} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

// ---------- Tag / Count / Avatar ----------
export type Tone = "neutral" | "primary" | "info" | "success" | "caution" | "critical";
const toneIcon: Record<Tone, IconName | undefined> = {
  neutral: undefined, primary: undefined, info: "info", success: "check-circle", caution: "warning-circle", critical: "x-circle",
};
export function Tag({ tone = "neutral", icon, children }: { tone?: Tone; icon?: IconName | null; children: ReactNode }) {
  const ic = icon === null ? undefined : icon ?? toneIcon[tone];
  return (
    <span className={`tag tag--${tone} ds-text-backoffice-label-sm`}>
      {ic && <Icon name={ic} />}
      {children}
    </span>
  );
}
export const Count = ({ children }: { children: ReactNode }) => <span className="count ds-text-backoffice-label-sm">{children}</span>;
export function Avatar({ name, size = "md" }: { name: string; size?: "md" | "sm" }) {
  return <span className={cx("avatar ds-text-backoffice-label-sm", size === "sm" && "avatar--sm")} title={name}>{initials(name)}</span>;
}
export function Person({ name, sub }: { name: string; sub?: string }) {
  return (
    <span className="picked person-cell">
      <Avatar name={name} />
      <span className="person-cell__tx">
        <span className="ellipsis">{name}</span>
        {sub && <span className="ds-text-backoffice-body-sm muted ellipsis">{sub}</span>}
      </span>
    </span>
  );
}

// ---------- Page header ----------
export function PageHeader({ crumbs, title, description, actions, big, aside }: {
  crumbs?: { label: string; href?: string }[]; title: string; description?: ReactNode; actions?: ReactNode; big?: boolean; aside?: ReactNode;
}) {
  return (
    <div className="page-head">
      {crumbs && (
        <nav className="crumbs ds-text-backoffice-body-sm" aria-label="Caminho">
          {crumbs.map((c, i) => (
            <span key={i} className="crumbs__item">
              {i > 0 && <Icon name="caret-right" />}
              {c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <div className="page-head__row">
        <div>
          <h1 className={big ? "ds-text-backoffice-heading-2xl" : "ds-text-backoffice-heading-xl"}>{title}</h1>
          {description && <p className="muted ds-text-backoffice-body-md">{description}</p>}
        </div>
        {aside}
        {actions && <div className="actions">{actions}</div>}
      </div>
    </div>
  );
}

// ---------- Panel / KPI ----------
export function Panel({ title, description, actions, children, footer, className, label }: {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; children: ReactNode; footer?: ReactNode; className?: string; label?: string;
}) {
  return (
    <section className={cx("panel ds-text-backoffice-body-md", className)} aria-label={label ?? (typeof title === "string" ? title : undefined)}>
      {(title || actions) && (
        <div className="ph">
          <div>
            {title && <h2 className="ds-text-backoffice-heading-md">{title}</h2>}
            {description && <p className="ds-text-backoffice-body-sm muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
      {footer && <div className="pf">{footer}</div>}
    </section>
  );
}
export type Kpi = { label: string; value: ReactNode; hint?: ReactNode; tip?: string };
export function KpiPanel({ items, loading, label = "Indicadores" }: { items: Kpi[]; loading?: boolean; label?: string }) {
  return (
    <section className="panel kpis ds-text-backoffice-body-md" aria-label={label} aria-busy={loading || undefined} style={{ ["--kpi-n" as string]: items.length }}>
      {items.map((k) => (
        <div className="kpi" key={k.label}>
          <span className="muted kpi__label">
            {k.label}
            {k.tip && <InfoTip text={k.tip} />}
          </span>
          {loading ? (
            <span className="sk" aria-hidden style={{ width: "60%", height: "var(--size-32)", marginTop: "var(--space-100)" }} />
          ) : (
            <span className="kpi__value ds-text-backoffice-numero-xl">{k.value}</span>
          )}
          {k.hint && !loading && <span className="ds-text-backoffice-body-sm muted">{k.hint}</span>}
        </div>
      ))}
    </section>
  );
}

// ---------- Tooltip (Info 16) ----------
export function InfoTip({ text }: { text: string }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPos({ x: Math.min(r.left, window.innerWidth - 250), y: r.bottom + 6 });
  };
  return (
    <>
      <button ref={ref} type="button" className="tipbtn" aria-label={text} onMouseEnter={show} onMouseLeave={() => setPos(null)} onFocus={show} onBlur={() => setPos(null)}>
        <Icon name="info" />
      </button>
      {pos && <span className="tooltip ds-text-backoffice-body-sm" role="tooltip" style={{ left: pos.x, top: pos.y }}>{text}</span>}
    </>
  );
}

// ---------- Tabs (com traço deslizante) ----------
export function Tabs<T extends string>({ value, onChange, items, label }: {
  value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number; disabled?: boolean }[]; label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ink, setInk] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el) setInk({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, items.length]);
  return (
    <div className="tabs ds-text-backoffice-body-md" role="tablist" aria-label={label} ref={ref}>
      {items.map((t) => (
        <button key={t.value} type="button" role="tab" className="tab" aria-selected={t.value === value} disabled={t.disabled} onClick={() => onChange(t.value)}>
          {t.label}
          {t.count !== undefined && <Count>{t.count}</Count>}
        </button>
      ))}
      <span className="tabs__ink" style={{ left: ink.left, width: ink.width }} />
    </div>
  );
}

// ---------- Segmented ----------
export function Segmented<T extends string>({ value, onChange, items, label, fit, className }: {
  value: T; onChange: (v: T) => void; items: { value: T; label: string; icon?: IconName }[]; label: string; fit?: boolean; className?: string;
}) {
  return (
    <div className={cx("seg", fit && "segf", className, "ds-text-backoffice-body-md")} role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button key={it.value} type="button" role="radio" aria-checked={it.value === value} className="seg__i" onClick={() => onChange(it.value)}>
          {it.icon && <Icon name={it.icon} size={16} />}
          {it.label}
        </button>
      ))}
    </div>
  );
}

// ---------- Toggle / Checkbox ----------
export function Toggle({ checked, onChange, label, description, disabled, hideLabel }: {
  checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean; hideLabel?: boolean;
}) {
  return (
    <button type="button" className="toggle" role="switch" aria-checked={checked} disabled={disabled} aria-label={hideLabel ? label : undefined} onClick={() => onChange(!checked)}>
      <span className="toggle__t" />
      {!hideLabel && (
        <span className="check__tx">
          <span className="ds-text-backoffice-label-md">{label}</span>
          {description && <span className="ds-text-backoffice-body-sm muted">{description}</span>}
        </span>
      )}
    </button>
  );
}
export function Checkbox({ checked, onChange, label }: { checked: boolean | "mixed"; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" className="cb" role="checkbox" aria-checked={checked} aria-label={label} onClick={(e) => { e.stopPropagation(); onChange(checked !== true); }}>
      <Icon name="check" className="i-check" />
      <Icon name="minus" className="i-minus" />
    </button>
  );
}
export function CheckRow({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  return (
    <button type="button" className="check" role="checkbox" aria-checked={checked} aria-disabled={disabled || undefined} disabled={disabled} onClick={() => onChange(!checked)}>
      <span className="cb" aria-checked={checked}>
        <Icon name="check" className="i-check" />
      </span>
      <span className="check__tx">
        <span className="ds-text-backoffice-label-md">{label}</span>
        {description && <span className="ds-text-backoffice-body-sm muted">{description}</span>}
      </span>
    </button>
  );
}

// ---------- Alert / Empty / Score / Progress / Skeleton ----------
export function Alert({ tone, title, children, action }: { tone: "info" | "success" | "warning" | "critical"; title: string; children?: ReactNode; action?: ReactNode }) {
  const icon: IconName = tone === "success" ? "check-circle" : tone === "warning" ? "warning" : tone === "critical" ? "warning-circle" : "info";
  return (
    <div className={`alert alert--${tone}`} role={tone === "critical" ? "alert" : "status"}>
      <Icon name={icon} />
      <div className="alert__txt">
        <p className="alert__t ds-text-backoffice-label-md">{title}</p>
        {children && <div className="ds-text-backoffice-body-sm">{children}</div>}
      </div>
      {action && <div className="alert__act">{action}</div>}
    </div>
  );
}
export function Empty({ icon = "magnifying-glass", title, text, action, inPanel }: { icon?: IconName; title: string; text: string; action?: ReactNode; inPanel?: boolean }) {
  return (
    <div className={cx("empty ds-text-backoffice-body-md", inPanel && "panel")}>
      <Icon name={icon} />
      <h3 className="ds-text-backoffice-heading-md">{title}</h3>
      <p className="muted">{text}</p>
      {action}
    </div>
  );
}
export function Progress({ value, label, tone = "primary" }: { value: number; label?: string; tone?: "primary" | "success" | "caution" | "critical" }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cx("prog prog--inline", `prog--${tone}`)}>
      <div className="prog__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
        <div className="prog__fill" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}
export function SkeletonRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  const widths = ["22%", "18%", "14%", "12%", "16%", "10%"];
  return (
    <div aria-hidden>
      {Array.from({ length: rows }).map((_, r) => (
        <div className="sk-row" key={r}>
          <span className="sk" style={{ width: "var(--size-28)", height: "var(--size-28)", borderRadius: "var(--radius-round)" }} />
          {Array.from({ length: cols }).map((__, c) => (
            <span key={c} className="sk" style={{ width: widths[(r + c) % widths.length], height: "var(--size-16)" }} />
          ))}
        </div>
      ))}
    </div>
  );
}

// ---------- Description list ----------
export function DescList({ items, cols = 4 }: { items: { label: string; value: ReactNode }[]; cols?: 2 | 4 }) {
  return (
    <div className={cx("dl", cols === 4 && "dl--4")}>
      {items.map((it) => (
        <div className="di" key={it.label}>
          <span className="di__l ds-text-backoffice-body-sm">{it.label}</span>
          <span className="di__v">{it.value || "—"}</span>
        </div>
      ))}
    </div>
  );
}

/** Fecha popovers ao clicar fora ou com Esc. */
export function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, ref]);
}
