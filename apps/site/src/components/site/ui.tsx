import Link from "next/link";
import type { IconName } from "@/components/ds/Icon";
import { Cubes } from "./art";
import { SS27Logo } from "./SS27Logo";

export function SIcon({ name, className = "", label }: { name: IconName; className?: string; label?: string }) {
  return (
    <svg className={`ic ${className}`} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined}>
      <use href={`#i-${name}`} />
    </svg>
  );
}

/** Logo oficial SmartSummit 2027 (SVG). */
export function SiteLogo({ xl, href = "/" }: { xl?: boolean; href?: string | null }) {
  const cls = `slogo ${xl ? "slogo--xl" : ""}`;
  if (!href) return <span className={cls}><SS27Logo /></span>;
  return <Link href={href} className={cls} aria-label="SmartSummit 2027, página inicial"><SS27Logo title="SmartSummit 2027" /></Link>;
}

export function PageHead({ crumb, title, lead, children }: { crumb: string; title: string; lead: string; children?: React.ReactNode }) {
  return (
    <header className="phead">
      <Cubes className="phead__art" />
      <div className="wrap">
        <div className="phead__in">
          <nav className="crumb" aria-label="Caminho"><Link href="/">Início</Link><span aria-hidden>›</span><span aria-current="page">{crumb}</span></nav>
          <h1 className="h-xl">{title}</h1>
          <p className="lead">{lead}</p>
          {children}
        </div>
      </div>
    </header>
  );
}

export function SymplaButton({ url, label = "Inscreva-se na Sympla", variant = "teal" }: { url: string; label?: string; variant?: "teal" | "purple" | "ghost" }) {
  return (
    <a className={`sbtn sbtn--${variant}`} href={url} target="_blank" rel="noreferrer">
      <SIcon name="ticket" />{label}<SIcon name="arrow-up-right" />
    </a>
  );
}

export function CtaBand({ url }: { url: string }) {
  return (
    <section className="band">
      <div className="wrap">
        <div className="cta">
          <Cubes className="cta__art" />
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 className="h-lg">Garanta seu lugar na edição de 10 anos</h2>
            <p style={{ color: "rgba(255,255,255,.8)" }}>Os lotes viram de preço conforme as vendas. A compra é feita na Sympla, com nota fiscal e certificado.</p>
          </div>
          <SymplaButton url={url} label="Comprar ingresso" />
        </div>
      </div>
    </section>
  );
}
