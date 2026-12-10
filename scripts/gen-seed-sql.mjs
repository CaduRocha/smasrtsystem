#!/usr/bin/env node
/**
 * Gera o seed do banco a partir dos MESMOS dados de exemplo do app (packages/shared/src/lib/data/mock/seed.ts):
 *   supabase/seed.sql                              → local (npx supabase db reset): configuração + amostras + login de demonstração
 *   supabase/homologacao/01_dados_homologacao.sql  → homologação: configuração + 1 amostra de cada (sem login)
 *   supabase/producao/01_configuracao.sql          → produção: só a configuração do PRD (sem amostras, sem login)
 * Uso: npm run db:seed-sql
 */
import { build } from "esbuild";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const shared = join(root, "packages/shared/src");
const tmp = join(root, "node_modules/.cache/seed-entry.cjs");
mkdirSync(dirname(tmp), { recursive: true });
await build({
  stdin: { contents: `export * as seed from "./lib/data/mock/seed"; export * as schema from "./lib/data/supabase/schema";`, resolveDir: shared, loader: "ts" },
  bundle: true, platform: "node", format: "cjs", outfile: tmp, logLevel: "error",
});
const { seed, schema } = createRequire(import.meta.url)(tmp);
rmSync(tmp);

const TEXT_ARRAYS = new Set(["benefits", "perks", "participants", "tags"]);
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const lit = (col, v) => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v) && TEXT_ARRAYS.has(col)) return v.length ? `array[${v.map(q).join(", ")}]::text[]` : "'{}'::text[]";
  if (typeof v === "object") return `${q(JSON.stringify(v))}::jsonb`;
  return q(v);
};
const insert = (key, rows) => {
  const def = schema.TABLES[key];
  const out = rows.map((r) => schema.toRow(def, r));
  if (!out.length) return "";
  const cols = [...new Set(out.flatMap((r) => Object.keys(r)))];
  return `insert into public.${def.table} (${cols.join(", ")}) values\n` +
    out.map((r) => `  (${cols.map((c) => lit(c, r[c])).join(", ")})`).join(",\n") + "\non conflict (id) do nothing;\n";
};
const talkSpeakers = seed.talks.flatMap((t) => t.speakers.map((s, i) => `  (${q(t.id)}, ${q(s.speakerId)}, ${q(s.role)}, ${i})`));

const HEAD = "-- Gerado por scripts/gen-seed-sql.mjs a partir de packages/shared/src/lib/data/mock/seed.ts. Não edite à mão.";
// Produção: só configuração (edição, perfis, território/trilha e palco iniciais, cotas, ingressos, 8 camarotes livres)
const freeBooths = seed.booths.map(({ buyer, company, contact, saleDate, payment, ...b }) => ({ ...b, status: "disponivel", notes: "" }));
const config = [
  HEAD,
  "-- PRODUÇÃO: só a configuração do PRD. Sem amostras e sem login. Rode uma vez, depois de `supabase db push`.",
  "begin;",
  insert("events", seed.events),
  insert("roles", seed.roles),
  insert("tracks", seed.tracks),
  insert("stages", seed.stages),
  insert("sponsorCategories", seed.sponsorCategories),
  insert("ticketCategories", seed.ticketCategories),
  insert("booths", freeBooths),
  "commit;",
].filter(Boolean).join("\n");

const body = [
  HEAD,
  "-- Configuração inicial do PRD (perfis, categorias de cota e de ingresso, 8 camarotes) + 1 amostra de cada funcionalidade.",
  "begin;",
  insert("events", seed.events),
  insert("roles", seed.roles),
  insert("users", seed.users),
  insert("tracks", seed.tracks),
  insert("stages", seed.stages),
  insert("sponsorCategories", seed.sponsorCategories),
  insert("sponsors", seed.sponsors),
  insert("speakers", seed.speakers),
  insert("talks", seed.talks),
  talkSpeakers.length ? `insert into public.talk_speakers (talk_id, speaker_id, role, position) values\n${talkSpeakers.join(",\n")}\non conflict do nothing;\n` : "",
  insert("sessions", seed.sessions),
  insert("ticketCategories", seed.ticketCategories),
  insert("ticketImports", seed.ticketImports),
  insert("ticketSales", seed.ticketSales),
  insert("booths", seed.booths),
  insert("tasks", seed.tasks),
  insert("notifications", seed.notifications),
  "commit;",
].filter(Boolean).join("\n");

const demo = seed.users[0];
const demoLogin = `
-- ---------- Só no ambiente local: login de demonstração (${demo.email} / smart2027) ----------
-- O trigger on_auth_user_created liga este login ao perfil de mesmo e-mail.
do $$
declare uid uuid := gen_random_uuid();
begin
  if not exists (select 1 from auth.users where email = ${q(demo.email)}) then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', ${q(demo.email)},
            crypt('smart2027', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', ${q(demo.email)}, 'email_verified', true), 'email', now(), now(), now());
  end if;
end $$;
`;

writeFileSync(join(root, "supabase/seed.sql"), body + demoLogin);
mkdirSync(join(root, "supabase/homologacao"), { recursive: true });
writeFileSync(join(root, "supabase/homologacao/01_dados_homologacao.sql"), body.replace("-- Configuração inicial", "-- HOMOLOGAÇÃO: configuração inicial"));
mkdirSync(join(root, "supabase/producao"), { recursive: true });
writeFileSync(join(root, "supabase/producao/01_configuracao.sql"), config);
console.log("ok: supabase/seed.sql, supabase/homologacao/01_dados_homologacao.sql e supabase/producao/01_configuracao.sql");
