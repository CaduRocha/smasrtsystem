"use client";
import { useEffect, useState } from "react";
import type { IconName } from "@/components/ds/Icon";
import { siteUrl } from "@/lib/urls";
import { SS27Logo } from "./SS27Logo";

/**
 * Moldura das páginas públicas do palestrante (link de divulgação), servidas pelo app do admin.
 * Regra: quem chega aqui não vê nenhum caminho para o painel ou o login do admin.
 * Todos os links levam ao site oficial (www.smartsummit.com.br).
 */
const SITE = siteUrl("/");

export function SIcon({ name, className = "", label }: { name: IconName; className?: string; label?: string }) {
  return (
    <svg className={`ic ${className}`} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined}>
      <use href={`#i-${name}`} />
    </svg>
  );
}

function KitLogo() {
  return <a href={SITE} className="slogo" aria-label="SmartSummit 2027, ir para o site"><SS27Logo title="SmartSummit 2027" /></a>;
}

/** Cabeçalho: logo, "Compartilhe" e "Ir para o site". */
export function KitHeader() {
  const [top, setTop] = useState(true);
  useEffect(() => {
    const f = () => setTop(window.scrollY < 24);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const share = async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    // celular: menu nativo com o link; computador: rola até o bloco de compartilhar do kit
    if (nav.share && window.matchMedia("(pointer: coarse)").matches) {
      try { await nav.share({ title: document.title, url: window.location.href }); return; } catch (e) { if ((e as Error)?.name === "AbortError") return; }
    }
    document.getElementById("compartilhe")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <header className={`shead shead--speaker ${top ? "is-top" : ""}`}>
      <div className="wrap shead__in">
        <KitLogo />
        <div className="shead__right">
          <button type="button" className="sbtn sbtn--teal sbtn--sm" onClick={share}><SIcon name="share-network" />Compartilhe</button>
          <a className="shead__site" href={SITE} target="_blank" rel="noreferrer" aria-label="Ir para o site do SmartSummit"><span className="shead__site-long">Ir para o site</span><span className="shead__site-short">Site</span><SIcon name="arrow-up-right" /></a>
        </div>
      </div>
    </header>
  );
}

export function KitFooter() {
  return (
    <footer className="sfoot sfoot--kit">
      <div className="wrap">
        <div className="sfoot__kit">
          <KitLogo />
          <p>04 e 05 de março de 2027 · ExpoRio Cidade Nova · Rio de Janeiro · Realização InvestSmart</p>
          <a href={SITE} target="_blank" rel="noreferrer">www.smartsummit.com.br</a>
        </div>
      </div>
    </footer>
  );
}

/** Link que não bate com nenhum palestrante confirmado. */
export function KitNotFound() {
  return (
    <header className="phead kit-hero kit-hero--empty">
      <div className="wrap">
        <div className="phead__in">
          <h1 className="h-xl">Link não encontrado</h1>
          <p className="lead">Confira o endereço que você recebeu da equipe do SmartSummit.</p>
          <p><a className="sbtn sbtn--teal" href={SITE}>Ir para o site do SmartSummit<SIcon name="arrow-up-right" /></a></p>
        </div>
      </div>
    </header>
  );
}
