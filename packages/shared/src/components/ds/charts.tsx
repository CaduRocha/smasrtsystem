"use client";
/**
 * Gráficos do backoffice, desenhados em SVG no tamanho real do contêiner.
 * Regras do DS (Dataviz): séries em --color-dataviz-categorical-01…08 em ordem fixa,
 * grade horizontal de 3 a 5 linhas, um eixo Y, linha de 2px, barra até 24px com canto
 * só na ponta, texto nunca na cor da série, tooltip invertido.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

const SERIES = (i: number) => `var(--color-dataviz-categorical-${String((i % 8) + 1).padStart(2, "0")})`;
export const seriesColor = SERIES;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceStep(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
/** Máximo do eixo múltiplo de um passo "redondo" (4 divisões). */
function niceMax(v: number) {
  if (v <= 0) return 4;
  const step = niceStep(v / 4);
  return Math.ceil(v / step) * step;
}

export function Legend({ items }: { items: { label: string; sub?: string; color: string }[] }) {
  return (
    <div className="legend">
      {items.map((it) => (
        <span className="lg" key={it.label}>
          <span className="lg__dot" style={{ background: it.color }} />
          <span><b className="ds-text-backoffice-label-sm">{it.label}</b>{it.sub && <span className="ds-text-backoffice-body-sm muted">{it.sub}</span>}</span>
        </span>
      ))}
    </div>
  );
}

type Tip = { x: number; y: number; title: string; rows: { color: string; label: string; value: string }[] } | null;
function ChartTip({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div className="chart-tip ds-text-backoffice-body-sm" style={{ left: tip.x, top: tip.y }}>
      <b className="ds-text-backoffice-label-sm">{tip.title}</b>
      {tip.rows.map((r) => (
        <span className="chart-tip__row" key={r.label}><span className="dot" style={{ background: r.color }} /><span>{r.label}</span><b>{r.value}</b></span>
      ))}
    </div>
  );
}

export function LineChart({ labels, series, height = 260, format, area, label }: {
  labels: string[]; series: { name: string; values: number[]; dashed?: boolean; color?: string }[]; height?: number;
  format: (v: number) => string; area?: boolean; label: string;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 64, r: 16, t: 12, b: 28 };
  const H = height;
  const raw = Math.max(1, ...series.flatMap((s) => s.values)) * 1.05;
  const max = niceMax(raw);
  const ticks = Math.round(max / niceStep(raw / 4));
  const iw = Math.max(10, W - pad.l - pad.r), ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (labels.length <= 1 ? 0 : (i / (labels.length - 1)) * iw);
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const step = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor(iw / 72))));
  const onMove = (e: React.MouseEvent) => {
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - pad.l) / iw) * (labels.length - 1));
    setHover(Math.max(0, Math.min(labels.length - 1, i)));
  };
  return (
    <div className="chart" ref={ref}>
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label={label} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
          {Array.from({ length: ticks + 1 }).map((_, i) => {
            const v = (max / ticks) * i;
            return (
              <g key={i}>
                <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} style={{ stroke: i === 0 ? "var(--color-dataviz-axis)" : "var(--color-dataviz-grid)" }} strokeWidth={1} />
                <text x={pad.l - 10} y={y(v) + 4} textAnchor="end">{format(v)}</text>
              </g>
            );
          })}
          {labels.map((l, i) => (i % step === 0 || i === labels.length - 1) && W > 360 ? <text key={i} x={x(i)} y={H - 8} textAnchor="middle">{l}</text> : null)}
          {series.map((s, si) => {
            const c = s.color ?? SERIES(si);
            const d = s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
            return (
              <g key={s.name}>
                {area && si === 0 && <path d={`${d} L${x(s.values.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`} style={{ fill: c }} opacity={0.12} />}
                <path d={d} fill="none" style={{ stroke: c }} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dashed ? "4 4" : undefined} />
              </g>
            );
          })}
          {hover !== null && (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} style={{ stroke: "var(--color-neutral-border-strong)" }} strokeWidth={1} />
              {series.map((s, si) => <circle key={s.name} cx={x(hover)} cy={y(s.values[hover])} r={5} style={{ fill: s.color ?? SERIES(si), stroke: "var(--color-neutral-bg-surface)" }} strokeWidth={2} />)}
            </g>
          )}
        </svg>
      )}
      <ChartTip tip={hover === null ? null : {
        x: Math.min(Math.max(8, x(hover) + 12), W - 236), y: 8, title: labels[hover],
        rows: series.map((s, si) => ({ color: s.color ?? SERIES(si), label: s.name, value: format(s.values[hover]) })),
      }} />
    </div>
  );
}

export function BarChart({ labels, series, height = 260, format, label }: {
  labels: string[]; series: { name: string; values: number[]; color?: string }[]; height?: number; format: (v: number) => string; label: string;
}) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 64, r: 16, t: 12, b: 28 };
  const H = height;
  const raw = Math.max(1, ...series.flatMap((s) => s.values)) * 1.05;
  const max = niceMax(raw);
  const ticks = Math.round(max / niceStep(raw / 4));
  const iw = Math.max(10, W - pad.l - pad.r), ih = H - pad.t - pad.b;
  const band = iw / labels.length;
  const gap = 2;
  const bw = Math.min(24, (band * 0.6 - gap * (series.length - 1)) / series.length);
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  // em telas estreitas, pula rótulos para não encavalar (o mais recente sempre aparece)
  const step = Math.max(1, Math.ceil((Math.max(0, ...labels.map((l) => l.length)) * 7 + 8) / band));
  return (
    <div className="chart" ref={ref}>
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
          {Array.from({ length: ticks + 1 }).map((_, i) => {
            const v = (max / ticks) * i;
            return (
              <g key={i}>
                <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} style={{ stroke: i === 0 ? "var(--color-dataviz-axis)" : "var(--color-dataviz-grid)" }} strokeWidth={1} />
                <text x={pad.l - 10} y={y(v) + 4} textAnchor="end">{format(v)}</text>
              </g>
            );
          })}
          {labels.map((l, i) => {
            const cx0 = pad.l + band * i + band / 2;
            const total = bw * series.length + gap * (series.length - 1);
            return (
              <g key={l} onMouseEnter={() => setHover(i)}>
                <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill="transparent" />
                {hover === i && <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} style={{ fill: "var(--color-neutral-bg-surface-hover)" }} />}
                {series.map((s, si) => {
                  const v = s.values[i];
                  const bx = cx0 - total / 2 + si * (bw + gap);
                  const by = y(v);
                  const h = Math.max(0, pad.t + ih - by);
                  const r = Math.min(4, bw / 2, h);
                  return <path key={s.name} d={`M${bx} ${pad.t + ih} V${by + r} Q${bx} ${by} ${bx + r} ${by} H${bx + bw - r} Q${bx + bw} ${by} ${bx + bw} ${by + r} V${pad.t + ih} Z`} style={{ fill: s.color ?? SERIES(si) }} />;
                })}
                {(labels.length - 1 - i) % step === 0 && <text x={cx0} y={H - 8} textAnchor="middle">{l}</text>}
              </g>
            );
          })}
        </svg>
      )}
      <ChartTip tip={hover === null ? null : {
        x: Math.min(pad.l + band * hover + band / 2 + 12, W - 236), y: 8, title: labels[hover],
        rows: series.map((s, si) => ({ color: s.color ?? SERIES(si), label: s.name, value: format(s.values[hover]) })),
      }} />
    </div>
  );
}

/** Barras horizontais em HTML (rótulo, barra com % e valor escrito). */
export function HBars({ items, format, max }: { items: { label: ReactNode; value: number; color?: string; sub?: string }[]; format: (v: number) => string; max?: number }) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="hbars">
      {items.map((it, i) => (
        <div className="hbar" key={i}>
          <span className="hbar__l ds-text-backoffice-body-md">{it.label}{it.sub && <span className="ds-text-backoffice-body-sm muted"> · {it.sub}</span>}</span>
          <span className="hbar__track"><span className="hbar__fill" style={{ width: `${(it.value / m) * 100}%`, background: it.color ?? "var(--color-dataviz-sequential-03)" }} /></span>
          <span className="hbar__v ds-text-backoffice-label-md">{format(it.value)}</span>
        </div>
      ))}
    </div>
  );
}

/** Donut de no máximo 5 fatias (DS), 2px entre fatias. */
export function Donut({ items, format, center, size = 168 }: { items: { label: string; value: number }[]; format: (v: number) => string; center?: ReactNode; size?: number }) {
  const total = items.reduce((a, b) => a + b.value, 0) || 1;
  const r = size / 2 - 14, c = size / 2, sw = 22;
  let acc = 0;
  const gapA = 0.012;
  return (
    <div className="donut">
      <div className="donut__fig" style={{ width: size, height: size }}>
        <svg width={size} height={size} role="img" aria-label={items.map((i) => `${i.label}: ${format(i.value)}`).join(", ")}>
          {items.map((it, i) => {
            const a0 = (acc / total) * Math.PI * 2 + gapA;
            acc += it.value;
            const a1 = (acc / total) * Math.PI * 2 - gapA;
            const p = (a: number) => `${c + r * Math.sin(a)} ${c - r * Math.cos(a)}`;
            const large = a1 - a0 > Math.PI ? 1 : 0;
            return <path key={it.label} d={`M${p(a0)} A${r} ${r} 0 ${large} 1 ${p(Math.max(a0, a1))}`} fill="none" style={{ stroke: SERIES(i) }} strokeWidth={sw} />;
          })}
        </svg>
        {center && <div className="donut__c">{center}</div>}
      </div>
      <div className="donut__legend">
        {items.map((it, i) => (
          <div className="donut__row" key={it.label}>
            <span className="dot" style={{ background: SERIES(i) }} />
            <span className="ds-text-backoffice-body-md">{it.label}</span>
            <span className="ds-text-backoffice-label-md num">{format(it.value)}</span>
            <span className="ds-text-backoffice-body-sm muted num">{Math.round((it.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
