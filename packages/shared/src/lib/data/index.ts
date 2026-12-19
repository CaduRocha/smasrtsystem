/**
 * Ponto único de acesso a dados.
 *
 * - Sem variáveis do Supabase: DataSource em memória com os dados de exemplo (protótipo, artefatos).
 * - Com NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY: Supabase (mesma interface, ver source.ts).
 *   No site, NEXT_PUBLIC_DATA_AUDIENCE=public faz palestrantes e patrocinadores lerem as views públicas.
 * Nenhuma tela muda entre um e outro.
 */
import type { DataSource } from "./source";
import { mockDataSource, CURRENT_EVENT_ID as MOCK_EVENT_ID } from "./mock";
import { SUPABASE_ENABLED } from "./supabase/client";
import { createSupabaseDataSource } from "./supabase";

export const IS_MOCK = !SUPABASE_ENABLED;
export const db: DataSource = IS_MOCK ? mockDataSource : createSupabaseDataSource(process.env.NEXT_PUBLIC_DATA_AUDIENCE === "public" ? "public" : "team");
/** Leitura pública (views sem dados pessoais), para as páginas públicas servidas pelo admin, como o link do palestrante. */
export const publicDb: DataSource = IS_MOCK ? mockDataSource : createSupabaseDataSource("public");

/** Edição atual (site e formulário público). No banco, o seed usa o mesmo UUID; dá para trocar por variável. */
export const CURRENT_EVENT_ID = process.env.NEXT_PUBLIC_EVENT_ID || MOCK_EVENT_ID;

export { TEAM, ROLE_IDS, DEMO_USER_ID } from "./mock";
export type * from "./types";
export type { DataSource, Repository, SpeakerApplication } from "./source";
