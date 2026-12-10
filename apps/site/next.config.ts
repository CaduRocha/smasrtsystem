import type { NextConfig } from "next";

/** Site público: smartsummit.com.br (domínio principal). */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // código compartilhado em packages/shared (camada de dados, DS, utilitários)
  experimental: { externalDir: true },
  // homologação e local nunca são indexados (só produção aparece no Google)
  async headers() {
    return process.env.NEXT_PUBLIC_APP_ENV === "producao" ? [] : [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
