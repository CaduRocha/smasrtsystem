import type { NextConfig } from "next";

/** Backoffice: admin.smartsummit.com.br (endereço próprio, fora do site público). */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  experimental: { externalDir: true },
  // nunca indexar o backoffice
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
