/**
 * Leitura de planilhas da importação (PRD 17): XLSX (primeira aba) ou CSV (vírgula ou ponto e vírgula).
 * Devolve os nomes das colunas (1ª linha) e as linhas como texto. Datas viram AAAA-MM-DD.
 */
import { readSheet } from "read-excel-file/browser";

export type Parsed = { columns: string[]; rows: Record<string, string>[] };
const MAX_BYTES = 10 * 1024 * 1024;

const cell = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "number") return String(v).replace(".", ",");
  return String(v).trim();
};

function parseCsv(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

export async function readSpreadsheet(file: File): Promise<Parsed> {
  if (file.size > MAX_BYTES) throw new Error("Arquivo maior que 10 MB.");
  const name = file.name.toLowerCase();
  let grid: string[][];
  if (name.endsWith(".csv")) grid = parseCsv((await file.text()).replace(/^﻿/, ""));
  else if (name.endsWith(".xlsx")) grid = (await readSheet(file)).map((r) => r.map(cell));
  else throw new Error("Use um arquivo .xlsx ou .csv.");
  if (grid.length < 2) throw new Error("A planilha não tem linhas de dados.");
  const columns = grid[0].map((c, i) => c.trim() || `Coluna ${i + 1}`);
  const rows = grid.slice(1).map((r) => Object.fromEntries(columns.map((c, i) => [c, (r[i] ?? "").trim()])));
  return { columns, rows };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
/** Sugere o campo para cada coluna: pelo mapa conhecido (ex.: exportação da Sympla) ou pelo nome do campo. */
export function suggestMap(columns: string[], known: Record<string, string>, fields: { key: string; label: string }[]) {
  const byKnown = new Map(Object.entries(known).map(([c, f]) => [norm(c), f]));
  const byField = new Map(fields.flatMap((f) => [[norm(f.label), f.key], [norm(f.key), f.key]] as [string, string][]));
  return Object.fromEntries(columns.map((c) => [c, byKnown.get(norm(c)) ?? byField.get(norm(c)) ?? ""]));
}

/** "dd/mm/aaaa[ hh:mm]" ou ISO → "aaaa-mm-dd". */
export const toIsoDate = (v: string) => {
  const m = v.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : "";
};
/** "3.380,00", "3380,00", "R$ 3.380,00" ou "3380.5" → número. */
export const toNumber = (v: string) => {
  const s = v.replace(/[^\d,.-]/g, "");
  return Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s) || 0;
};
