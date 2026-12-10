/**
 * Gera as versões de página única do protótipo (artefatos), uma por app:
 *   node spa/build.mjs site   → spa-dist/site   (site público)
 *   node spa/build.mjs admin  → spa-dist/admin  (backoffice)
 * URLs dos artefatos em SPA_SITE_URL / SPA_ADMIN_URL (links cruzados entre os dois).
 */
import { build } from "esbuild";
import { existsSync, mkdirSync, writeFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";

const target = process.argv[2];
if (!["site", "admin"].includes(target)) { console.error("uso: node spa/build.mjs site|admin"); process.exit(1); }
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "spa-dist", target);
const SITE_URL = process.env.SPA_SITE_URL ?? "https://claude.ai/artifact/Fw9mQdRrJ8kYVUqrZYigxe";
const ADMIN_URL = process.env.SPA_ADMIN_URL ?? "https://admin.smartsummit.com.br";

/** "@/x" procura primeiro no app e depois em packages/shared (igual aos tsconfig dos apps). */
const dirs = [path.join(root, "apps", target, "src"), path.join(root, "packages/shared/src")];
const exts = ["", ".tsx", ".ts", "/index.tsx", "/index.ts"];
const atAlias = {
  name: "at-alias",
  setup(b) {
    b.onResolve({ filter: /^@\// }, (a) => {
      const rel = a.path.slice(2);
      for (const d of dirs) for (const e of exts) {
        const f = path.join(d, rel + e);
        if (existsSync(f) && statSync(f).isFile()) return { path: f };
      }
      return { errors: [{ text: `não encontrado: ${a.path}` }] };
    });
  },
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
await build({
  entryPoints: [path.join(root, `spa/${target}.tsx`)],
  bundle: true, minify: true, format: "esm", target: "es2020", outdir: out, entryNames: "app",
  assetNames: "fonts/[name]", jsx: "automatic",
  loader: { ".woff2": "file", ".woff": "file" },
  plugins: [atAlias],
  alias: { "next/link": path.join(root, "spa/shims/link.tsx"), "next/navigation": path.join(root, "spa/shims/navigation.ts") },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_HASH_ROUTES": '"1"',
    "process.env.NEXT_PUBLIC_SITE_URL": JSON.stringify(SITE_URL),
    "process.env.NEXT_PUBLIC_ADMIN_URL": JSON.stringify(ADMIN_URL),
    // artefatos do protótipo: sempre com os dados de exemplo em memória
    "process.env.NEXT_PUBLIC_SUPABASE_URL": '""',
    "process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY": '""',
    "process.env.NEXT_PUBLIC_DATA_AUDIENCE": '""',
    "process.env.NEXT_PUBLIC_EVENT_ID": '""',
  },
  logLevel: "warning",
});
const title = target === "site" ? "SmartSummit 2027 · Site" : "Backoffice · SmartSummit 2027";
writeFileSync(path.join(out, "index.html"), `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><link rel="stylesheet" href="app.css"></head>
<body style="margin:0"><div id="root"></div><script type="module" src="app.js"></script></body></html>
`);
console.log(`ok: spa-dist/${target}`);
