"use client";
import { adminUrl } from "@/lib/urls";
import { IS_MOCK } from "@/lib/data";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SIcon, SiteLogo } from "./ui";

export const SITE_NAV = [
  { href: "/", label: "Home" },
  { href: "/sobre", label: "Sobre o evento" },
  { href: "/palestrantes", label: "Palestrantes" },
  { href: "/programacao", label: "Programação" },
  { href: "/patrocinadores", label: "Patrocinadores" },
  { href: "/inscricoes", label: "Inscrições" },
];

export function SiteHeader({ symplaUrl }: { symplaUrl: string }) {
  const path = usePathname();
  const [top, setTop] = useState(true);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const f = () => setTop(window.scrollY < 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  useEffect(() => setOpen(false), [path]);
  return (
    <header className={`shead ${top && !open ? "is-top" : ""}`}>
      <div className="wrap shead__in">
        <SiteLogo />
        <nav className="shead__nav" aria-label="Principal">
          {SITE_NAV.map((n) => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>{n.label}</Link>)}
        </nav>
        <div className="shead__right">
          <a className="social" href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram do SmartSummit"><SIcon name="instagram-logo" /></a>
          <a className="sbtn sbtn--teal sbtn--sm" href={symplaUrl} target="_blank" rel="noreferrer">Inscreva-se</a>
          <button type="button" className="shead__menu" aria-expanded={open} aria-controls="mnav" aria-label={open ? "Fechar menu" : "Abrir menu"} onClick={() => setOpen((o) => !o)}>
            <SIcon name={open ? "x" : "list"} />
          </button>
        </div>
      </div>
      <nav id="mnav" className={`mnav ${open ? "is-open" : ""}`} aria-label="Menu">
        {SITE_NAV.map((n) => <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>{n.label}</Link>)}
        <a className="sbtn sbtn--teal" href={symplaUrl} target="_blank" rel="noreferrer">Inscreva-se na Sympla</a>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="sfoot">
      <div className="wrap">
        <div className="sfoot__grid">
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <SiteLogo />
            <p>O evento que conecta o Rio ao futuro dos negócios. Realização InvestSmart.</p>
            <p>04 e 05 de março de 2027 · ExpoRio Cidade Nova · Rio de Janeiro</p>
          </div>
          <div>
            <h4>Evento</h4>
            <ul><li><Link href="/sobre">Sobre o evento</Link></li><li><Link href="/programacao">Programação</Link></li><li><Link href="/palestrantes">Palestrantes</Link></li><li><Link href="/sobre#local">Como chegar</Link></li></ul>
          </div>
          <div>
            <h4>Participe</h4>
            <ul><li><Link href="/inscricoes">Ingressos</Link></li><li><Link href="/inscricoes#grupos">Grupos e camarotes</Link></li><li><Link href="/patrocinadores#seja">Seja patrocinador</Link></li><li><Link href="/inscricoes#duvidas">Perguntas frequentes</Link></li></ul>
          </div>
          <div>
            <h4>Contato</h4>
            <ul><li>contato@smartsummit.exemplo</li><li><a href="https://instagram.com" target="_blank" rel="noreferrer">Instagram</a></li><li><a href="https://linkedin.com" target="_blank" rel="noreferrer">LinkedIn</a></li><li><a href={adminUrl("/login")}>Área da equipe</a></li></ul>
          </div>
        </div>
        <div className="sfoot__bottom">
          <span>© 2026 SmartSummit · Todos os direitos reservados.</span>
          {IS_MOCK && <span>Protótipo de interface. Palestrantes, patrocinadores e números são fictícios.</span>}
        </div>
      </div>
    </footer>
  );
}
