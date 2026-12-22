/**
 * DataSource do Supabase: mesma interface do mock (ver ../source.ts).
 * Cada Repository vira select/insert/update/delete na tabela; o RLS do banco aplica edição e permissões.
 * audience "public" (site): speakers e sponsors leem as views sem dados pessoais e não gravam.
 */
import type { DataSource, Repository, Query } from "../source";
import type { ID, Talk } from "../types";
import { getSupabase } from "./client";
import { TABLES, colOf, fromRow, isUuid, toRow, type TableDef, type TableKey } from "./schema";

const fail = (e: { message: string } | null, what: string) => { if (e) throw new Error(`${what}: ${e.message}`); };

function repo<T extends { id: ID }>(key: TableKey, audience: "public" | "team"): Repository<T> {
  const def: TableDef = TABLES[key];
  const readFrom = audience === "public" && def.publicView ? def.publicView : def.table;
  const isTalk = key === "talks";
  const select: string = isTalk ? "*, talk_speakers(speaker_id, role, position)" : "*";
  const db = () => getSupabase();
  const map = (row: Record<string, unknown>): T => {
    if (!isTalk) return fromRow<T>(def, row);
    const { talk_speakers, ...rest } = row as { talk_speakers?: { speaker_id: string; role: string; position: number }[] };
    const t = fromRow<Talk>(def, rest);
    t.speakers = (talk_speakers ?? []).sort((a, b) => a.position - b.position).map((s) => ({ speakerId: s.speaker_id, role: s.role as Talk["speakers"][number]["role"] }));
    return t as unknown as T;
  };
  const saveTalkSpeakers = async (id: ID, speakers?: Talk["speakers"]) => {
    if (!isTalk || !speakers) return;
    const { error: e1 } = await db().from("talk_speakers").delete().eq("talk_id", id);
    fail(e1, "talk_speakers");
    if (speakers.length) {
      const { error: e2 } = await db().from("talk_speakers").insert(speakers.map((s, i) => ({ talk_id: id, speaker_id: s.speakerId, role: s.role, position: i })));
      fail(e2, "talk_speakers");
    }
  };
  const get = async (id: ID) => {
    if (!isUuid(id)) return undefined;
    const { data, error } = await db().from(readFrom).select(select).eq("id", id).maybeSingle();
    fail(error, def.table);
    return data ? map(data as unknown as Record<string, unknown>) : undefined;
  };
  return {
    async list(where?: Query<T>) {
      // o Supabase devolve no máximo 1.000 linhas por consulta: busca em blocos até acabar
      const rows: Record<string, unknown>[] = [];
      for (let from = 0; ; from += 1000) {
        let q = db().from(readFrom).select(select);
        for (const [f, v] of Object.entries(where ?? {})) if (v !== undefined) q = q.eq(colOf(def, f), v as never);
        q = def.order ? q.order(def.order.column, { ascending: def.order.ascending }) : q.order("created_at", { ascending: false });
        const { data, error } = await q.order("id").range(from, from + 999);
        fail(error, def.table);
        rows.push(...((data ?? []) as unknown as Record<string, unknown>[]));
        if ((data?.length ?? 0) < 1000) break;
      }
      return rows.map(map);
    },
    get,
    async create(input) {
      const { data, error } = await db().from(def.table).insert(toRow(def, input as Record<string, unknown>)).select("id").single();
      fail(error, def.table);
      const id = (data as { id: ID }).id;
      await saveTalkSpeakers(id, (input as unknown as Talk).speakers);
      return (await get(id))!;
    },
    async update(id, patch) {
      const row = toRow(def, { ...(patch as Record<string, unknown>), id: undefined });
      delete row.id;
      if (Object.keys(row).length) {
        const { error } = await db().from(def.table).update(row).eq("id", id);
        fail(error, def.table);
      }
      await saveTalkSpeakers(id, (patch as unknown as Partial<Talk>).speakers);
      return (await get(id))!;
    },
    async remove(id) {
      const { error } = await db().from(def.table).delete().eq("id", id);
      fail(error, def.table);
    },
    async upsertMany(rows, key) {
      const col = colOf(def, String(key));
      const values = rows.map((r) => (r as Record<string, unknown>)[String(key)]).filter((v) => v != null);
      const existing = new Map<string, ID>();
      for (let at = 0; at < values.length; at += 200) { // em blocos, para a URL da consulta não estourar
        const { data, error } = await db().from(def.table).select(`id, ${col}`).in(col, values.slice(at, at + 200) as never[]);
        fail(error, def.table);
        for (const r of (data ?? []) as unknown as Record<string, unknown>[]) existing.set(String(r[col]).toLowerCase(), r.id as ID);
      }
      let created = 0, updated = 0;
      const inserts: Record<string, unknown>[] = [];
      for (const r of rows) {
        const id = existing.get(String((r as Record<string, unknown>)[String(key)]).toLowerCase());
        if (id) {
          const row = toRow(def, r as Record<string, unknown>); delete row.id;
          const { error: e } = await db().from(def.table).update(row).eq("id", id);
          fail(e, def.table); updated++;
        } else { inserts.push(toRow(def, r as Record<string, unknown>)); created++; }
      }
      if (inserts.length) { const { error: e } = await db().from(def.table).insert(inserts); fail(e, def.table); }
      return { created, updated };
    },
  };
}

export function createSupabaseDataSource(audience: "public" | "team"): DataSource {
  const r = <T extends { id: ID }>(k: TableKey) => repo<T>(k, audience);
  return {
    events: r("events"), speakers: r("speakers"), tracks: r("tracks"), talks: r("talks"), stages: r("stages"), sessions: r("sessions"),
    sponsorCategories: r("sponsorCategories"), sponsors: r("sponsors"), ticketCategories: r("ticketCategories"), ticketSales: r("ticketSales"),
    ticketImports: r("ticketImports"), booths: r("booths"), tasks: r("tasks"), notifications: r("notifications"), roles: r("roles"), users: r("users"), contacts: r("contacts"), leads: r("leads"),

    async submitSpeakerApplication(input) {
      const { data, error } = await getSupabase().rpc("submit_speaker_application", { p: input });
      fail(error, "Formulário");
      return data as { protocol: string; dup: boolean };
    },
    async uploadFile(bucket, file, folder) {
      const name = (file as File).name ?? "";
      const ext = (name.includes(".") ? name.split(".").pop()! : (file.type.split("/")[1] ?? "bin")).toLowerCase().replace("jpeg", "jpg").replace("svg+xml", "svg");
      const path = `${folder}/${crypto.randomUUID()}.${ext}`;
      const { error } = await getSupabase().storage.from(bucket).upload(path, file, { contentType: file.type || undefined, upsert: false });
      fail(error, "Upload");
      if (bucket === "sponsor-files") return `private:${bucket}/${path}`;
      return getSupabase().storage.from(bucket).getPublicUrl(path).data.publicUrl;
    },
    async fileUrl(ref) {
      if (!ref.startsWith("private:")) return ref;
      const [bucket, ...rest] = ref.slice("private:".length).split("/");
      const { data, error } = await getSupabase().storage.from(bucket).createSignedUrl(rest.join("/"), 3600);
      fail(error, "Arquivo");
      return data!.signedUrl;
    },
    async submitLead(input) {
      const { error } = await getSupabase().rpc("submit_lead", { p: input });
      fail(error, "Formulário");
    },
  };
}
