import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import "@/styles/ds/tokens.css";
import "@/styles/ds/base.css";
import "@/styles/ds/hubsmart.css";
import "@/styles/hubsmart-ext.css";
import "@/styles/smartsummit-theme.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
// Lexend: tipografia da marca usada nas artes geradas
import "@fontsource/lexend/400.css";
import "@fontsource/lexend/500.css";
import "@fontsource/lexend/700.css";

export const metadata: Metadata = {
  title: { default: "Backoffice · SmartSummit 2027", template: "%s · Backoffice · SmartSummit 2027" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/** Backoffice (admin.smartsummit.com.br): app separado do site público. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
