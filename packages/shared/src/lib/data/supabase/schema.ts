/**
 * Mapeamento entre o modelo do app (camelCase) e as tabelas do Supabase (snake_case).
 * Usado pelo DataSource do Supabase e pelo gerador do seed (scripts/gen-seed-sql.mjs).
 * Sem dependências: dá para importar no navegador, no servidor e no Node.
 */
export type Conv = (v: unknown) => unknown;
export interface TableDef {
  table: string;
  /** View de leitura para o site público (anon), sem dados pessoais. */
  publicView?: string;
  /** Renomeia campos que não seguem camel → snake. */
  cols?: Record<string, string>;
  /** Campos do app que não são colunas (tratados à parte ou derivados). */
  skip?: string[];
  /** Conversões banco → app e app → banco (por campo do app). */
  read?: Record<string, Conv>;
  write?: Record<string, Conv>;
  order?: { column: string; ascending: boolean };
}

const pad = (n: number) => String(n).padStart(2, "0");
const spParts = (iso: string) => {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d);
  const g = (t: string) => f.find((p) => p.type === t)?.value ?? "";
  return { d: g("day"), m: g("month"), y: g("year"), h: g("hour"), i: g("minute") };
};
/** timestamptz → "dd/mm/aaaa hh:mm" (horário de Brasília). */
export const brDateTime: Conv = (v) => { if (!v) return v; const p = spParts(String(v)); return `${p.d}/${p.m}/${p.y} ${p.h}:${p.i}`; };
/** "dd/mm/aaaa hh:mm" → ISO com fuso de Brasília (aceita ISO também). */
export const fromBrDateTime: Conv = (v) => {
  const m = String(v ?? "").match(/^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2}))?$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}T${m[4] ?? "00"}:${m[5] ?? "00"}:00-03:00` : v || null;
};
/** timestamp local "2026-12-01T21:14:00" → "2026-12-01 21:14". */
const localStamp: Conv = (v) => (v ? String(v).replace("T", " ").slice(0, 16) : v);
const hhmm: Conv = (v) => (v ? String(v).slice(0, 5) : v);
const relative: Conv = (v) => {
  if (!v) return "";
  const diff = (Date.now() - new Date(String(v)).getTime()) / 60000;
  if (diff < 60) return `há ${Math.max(1, Math.round(diff))} min`;
  if (diff < 1440) return `há ${Math.round(diff / 60)} h`;
  if (diff < 2880) return "ontem";
  return brDateTime(v) as string;
};
const lastAccess: Conv = (v) => (v ? brDateTime(v) : "Nunca acessou");
const drop: Conv = () => undefined;
/** numeric do Postgres pode chegar como texto: garante número. */
const num: Conv = (v) => (v === null || v === undefined ? v : Number(v));

export const TABLES = {
  events: { table: "events", read: { revenueGoal: num, ticketGoal: num, partyRevenueGoal: num, presaleRevenueGoal: num, warmupRevenueGoal: num, finalRevenueGoal: num }, order: { column: "start_date", ascending: false } },
  roles: { table: "roles", order: { column: "created_at", ascending: true } },
  users: { table: "profiles", cols: { lastAccess: "last_access_at" }, read: { lastAccess }, write: { lastAccess: drop }, order: { column: "created_at", ascending: true } },
  tracks: { table: "tracks" },
  stages: { table: "stages", order: { column: "created_at", ascending: true } },
  speakers: { table: "speakers", publicView: "public_speakers", read: { submittedAt: localStamp }, write: { emails: () => undefined } },
  sponsorCategories: { table: "sponsor_categories", cols: { order: "sort_order" }, read: { price: num }, order: { column: "sort_order", ascending: true } },
  sponsors: { table: "sponsors", publicView: "public_sponsors", read: { value: num } },
  talks: { table: "talks", skip: ["speakers"], write: { tags: (v) => (Array.isArray(v) ? v : []) } },
  sessions: { table: "sessions", cols: { start: "start_time", end: "end_time" }, read: { start: hhmm, end: hhmm }, order: { column: "date", ascending: true } },
  ticketCategories: { table: "ticket_categories", read: { price: num }, order: { column: "price", ascending: true } },
  ticketImports: { table: "ticket_imports", cols: { user: "user_name", rows: "row_count" }, read: { importedAt: brDateTime }, write: { importedAt: fromBrDateTime }, order: { column: "imported_at", ascending: false } },
  ticketSales: { table: "ticket_sales", read: { amount: num }, order: { column: "date", ascending: false } },
  booths: { table: "booths", read: { price: num }, order: { column: "code", ascending: true } },
  tasks: { table: "tasks", cols: { start: "start_date" } },
  contacts: { table: "contacts", read: { createdAt: brDateTime }, write: { createdAt: drop }, order: { column: "created_at", ascending: false } },
  leads: { table: "leads", read: { createdAt: brDateTime }, write: { createdAt: drop }, order: { column: "created_at", ascending: false } },
  notifications: { table: "notifications", cols: { at: "created_at", text: "body" }, read: { at: relative }, write: { at: drop } },
} satisfies Record<string, TableDef>;
export type TableKey = keyof typeof TABLES;

const snake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
export const colOf = (def: TableDef, field: string) => def.cols?.[field] ?? snake(field);
const fieldOf = (def: TableDef, column: string) => Object.entries(def.cols ?? {}).find(([, c]) => c === column)?.[0] ?? camel(column);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown) => typeof v === "string" && UUID.test(v);

/** Linha do banco → objeto do app. */
export function fromRow<T>(def: TableDef, row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [c, v] of Object.entries(row)) {
    const f = fieldOf(def, c);
    out[f] = def.read?.[f] ? def.read[f](v) : v === null ? undefined : v;
  }
  return out as T;
}
/** Objeto do app → linha do banco (undefined vira null para limpar o campo; id só se for UUID). */
export function toRow(def: TableDef, obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [f, v0] of Object.entries(obj)) {
    if (def.skip?.includes(f)) continue;
    if (f === "id" && !isUuid(v0)) continue;
    const v = def.write?.[f] ? def.write[f](v0) : v0;
    if (def.write?.[f] && v === undefined) continue;
    out[colOf(def, f)] = v === undefined ? null : v;
  }
  return out;
}
