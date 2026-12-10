/**
 * Versão de página única do SITE PÚBLICO (artefato do protótipo).
 * Mesmo código de apps/site; só a navegação muda: rotas no hash (#programacao).
 */
import "@/styles/ds/tokens.css";
import "@/styles/ds/base.css";
import "@/styles/site.css";
import "@fontsource/lexend/latin-300.css";
import "@fontsource/lexend/latin-400.css";
import "@fontsource/lexend/latin-500.css";
import "@fontsource/lexend/latin-600.css";
import "@fontsource/lexend/latin-700.css";
import { createRoot } from "react-dom/client";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { IconSprite } from "@/components/ds/Icon";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { CURRENT_EVENT_ID, db } from "@/lib/data";
import { adminUrl } from "@/lib/urls";

import Home from "@/app/page";
import Sobre from "@/app/sobre/page";
import Palestrantes from "@/app/palestrantes/page";
import Programacao from "@/app/programacao/page";
import Patrocinadores from "@/app/patrocinadores/page";
import Inscricoes from "@/app/inscricoes/page";
import PalestrantePublico from "@/app/palestrante/[slug]/page";

type AsyncPage = () => Promise<ReactNode>;
const PAGES: Record<string, AsyncPage> = {
  "/": Home, "/sobre": Sobre, "/palestrantes": Palestrantes, "/programacao": Programacao, "/patrocinadores": Patrocinadores, "/inscricoes": Inscricoes,
};

/** Link público do palestrante: rota dinâmica /palestrante/<slug> (no hash: #palestrante-<slug>). */
const speakerPages = new Map<string, AsyncPage>();
const speakerPage = (slug: string) => {
  if (!speakerPages.has(slug)) speakerPages.set(slug, () => PalestrantePublico({ params: Promise.resolve({ slug }) }));
  return speakerPages.get(slug)!;
};

/** As páginas do site são Server Components assíncronos: aqui são resolvidas no navegador. */
function SitePage({ page }: { page: AsyncPage }) {
  const [el, setEl] = useState<ReactNode>(null);
  useEffect(() => {
    let alive = true;
    setEl(null);
    page().then((n) => alive && setEl(n));
    return () => { alive = false; };
  }, [page]);
  return el ?? <div style={{ minHeight: "80vh" }} aria-busy="true" />;
}

function App() {
  const path = usePathname();
  const [sympla, setSympla] = useState("#");
  useEffect(() => { db.events.get(CURRENT_EVENT_ID).then((e) => setSympla(e?.symplaUrl ?? "#")); }, []);
  useEffect(() => { document.title = "SmartSummit 2027 · Site"; }, [path]);
  return (
    <div className="site">
      <p className="mockbar">Protótipo do site público (smartsummit.com.br) · dados fictícios · <a href={adminUrl("/login")} style={{ textDecoration: "underline" }}>abrir o backoffice</a></p>
      <SiteHeader symplaUrl={sympla} />
      <main id="conteudo"><SitePage page={path.startsWith("/palestrante/") ? speakerPage(path.slice("/palestrante/".length)) : PAGES[path] ?? Home} /></main>
      <SiteFooter />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<><IconSprite /><App /></>);
