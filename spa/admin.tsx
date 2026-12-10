/**
 * Versão de página única do BACKOFFICE (artefato do protótipo).
 * Mesmo código de apps/admin; rotas no hash (#palestrantes, #login).
 */
import "@/styles/ds/tokens.css";
import "@/styles/ds/base.css";
import "@/styles/ds/hubsmart.css";
import "@/styles/hubsmart-ext.css";
import "@/styles/smartsummit-theme.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/lexend/latin-400.css";
import "@fontsource/lexend/latin-500.css";
import "@fontsource/lexend/latin-700.css";
import { createRoot } from "react-dom/client";
import { useEffect, type ComponentType } from "react";
import { usePathname } from "next/navigation";
import { IconSprite } from "@/components/ds/Icon";
import { AdminShell } from "@/components/admin/Shell";
import { LoginScreen } from "@/components/admin/LoginScreen";
import { SpeakerSignupPublic } from "@/components/admin/SpeakerSignupPublic";
import { DsRoot } from "@/components/admin/Theme";

import Dashboard from "@/app/(painel)/page";
import Eventos from "@/app/(painel)/eventos/page";
import Palestrantes from "@/app/(painel)/palestrantes/page";
import Palestras from "@/app/(painel)/palestras/page";
import Patrocinadores from "@/app/(painel)/patrocinadores/page";
import Palcos from "@/app/(painel)/palcos/page";
import Programacao from "@/app/(painel)/programacao/page";
import Vendas from "@/app/(painel)/vendas/page";
import Camarotes from "@/app/(painel)/camarotes/page";
import Tarefas from "@/app/(painel)/tarefas/page";
import Usuarios from "@/app/(painel)/usuarios/page";
import Perfis from "@/app/(painel)/usuarios/perfis/page";

const PAGES: Record<string, ComponentType> = {
  "/": Dashboard, "/eventos": Eventos, "/palestrantes": Palestrantes, "/palestras": Palestras, "/patrocinadores": Patrocinadores,
  "/palcos": Palcos, "/programacao": Programacao, "/vendas": Vendas, "/camarotes": Camarotes,
  "/tarefas": Tarefas, "/usuarios": Usuarios, "/usuarios/perfis": Perfis,
};

function App() {
  const path = usePathname();
  useEffect(() => { document.title = path === "/login" ? "Entrar · Backoffice SmartSummit 2027" : path === "/seja-palestrante" ? "Cadastro de Palestrante · SmartSummit 2027" : "Backoffice · SmartSummit 2027"; }, [path]);
  if (path === "/login") return <DsRoot><LoginScreen /></DsRoot>;
  // rota pública (sem login): formulário "Seja palestrante"
  if (path === "/seja-palestrante") return <DsRoot><SpeakerSignupPublic /></DsRoot>;
  const Page = PAGES[path] ?? Dashboard;
  return <DsRoot><AdminShell><Page key={path} /></AdminShell></DsRoot>;
}

createRoot(document.getElementById("root")!).render(<><IconSprite /><App /></>);
