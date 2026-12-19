import type { Metadata, Viewport } from "next";
import "@/styles/kit.css";
import "@fontsource/lexend/300.css";
import "@fontsource/lexend/600.css";
import { IconSprite } from "@/components/ds/Icon";
import { KitFooter, KitHeader } from "@/components/kit/chrome";

/**
 * Rota PÚBLICA do backoffice (sem login, liberada no middleware): link de divulgação do palestrante (PRD 7.5).
 * Usa a identidade do site (kit.css, escopo .site), não o Design System do painel.
 * Nada aqui leva ao painel ou ao login: os links vão para o site oficial.
 */
export const metadata: Metadata = {
  // endereço absoluto da imagem da prévia do link (og:image)
  metadataBase: new URL(process.env.NEXT_PUBLIC_ADMIN_URL || "https://admin.smartsummit.com.br"),
  title: { default: "Palestrante · SmartSummit 2027", template: "%s" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#11094a" };

export default function SpeakerPublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <IconSprite />
      <KitHeader />
      <main id="conteudo">{children}</main>
      <KitFooter />
    </div>
  );
}
