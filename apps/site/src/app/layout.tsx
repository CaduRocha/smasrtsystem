import type { Metadata, Viewport } from "next";
import "@/styles/ds/tokens.css";
import "@/styles/ds/base.css";
import "@/styles/site.css";
import "@fontsource/lexend/300.css";
import "@fontsource/lexend/400.css";
import "@fontsource/lexend/500.css";
import "@fontsource/lexend/600.css";
import "@fontsource/lexend/700.css";
import { IconSprite } from "@/components/ds/Icon";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { CURRENT_EVENT_ID, db, IS_MOCK } from "@/lib/data";
import { IS_HML } from "@/lib/env";

/** Com Supabase, as páginas se atualizam sozinhas a cada 60 s (ISR), sem novo deploy. */
export const revalidate = 60;

export const metadata: Metadata = {
  title: { default: "SmartSummit 2027 · 4 e 5 de março · ExpoRio", template: "%s · SmartSummit 2027" },
  description: "O evento que conecta o Rio ao futuro dos negócios. 10ª edição, 4 e 5 de março de 2027, ExpoRio Cidade Nova.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#11094a" };

/** Site público (smartsummit.com.br): identidade SmartSummit (não usa o DS do backoffice). Conteúdo vem do DataSource. */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const event = await db.events.get(CURRENT_EVENT_ID);
  return (
    <html lang="pt-BR">
      <body>
        <div className="site">
          <IconSprite />
          {IS_MOCK && <p className="mockbar">Protótipo navegável · conteúdo e dados fictícios para validação visual</p>}
          {!IS_MOCK && IS_HML && <p className="mockbar">Homologação · ambiente de teste, não é o site oficial</p>}
          <SiteHeader symplaUrl={event?.symplaUrl ?? "#"} />
          <main id="conteudo">{children}</main>
          <SiteFooter />
        </div>
      </body>
    </html>
  );
}
