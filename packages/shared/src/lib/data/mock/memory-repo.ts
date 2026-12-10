import type { ID } from "../types";
import type { Query, Repository } from "../source";

let seq = 0;
export const newId = (prefix = "id") => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Simula a latência de rede para os estados de carregamento ficarem visíveis. */
const LATENCY = 120;
const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), LATENCY));

function matches<T>(row: T, where?: Query<T>) {
  if (!where) return true;
  return Object.entries(where).every(([k, v]) => v === undefined || (row as Record<string, unknown>)[k] === v);
}

/** Repositório em memória. Mantém o estado enquanto a aba estiver aberta (MOCK). */
export function memoryRepo<T extends { id: ID }>(seed: T[], prefix: string): Repository<T> {
  const rows: T[] = structuredClone(seed);
  const clone = <V,>(v: V) => structuredClone(v);
  return {
    async list(where) {
      return wait(clone(rows.filter((r) => matches(r, where))));
    },
    async get(id) {
      return wait(clone(rows.find((r) => r.id === id)));
    },
    async create(input) {
      const row = { ...input, id: input.id ?? newId(prefix) } as T;
      rows.unshift(row);
      return wait(clone(row));
    },
    async update(id, patch) {
      const i = rows.findIndex((r) => r.id === id);
      if (i < 0) throw new Error(`Registro ${id} não encontrado`);
      rows[i] = { ...rows[i], ...patch, id };
      return wait(clone(rows[i]));
    },
    async remove(id) {
      const i = rows.findIndex((r) => r.id === id);
      if (i >= 0) rows.splice(i, 1);
      return wait(undefined);
    },
    async upsertMany(input, key) {
      let created = 0;
      let updated = 0;
      for (const item of input) {
        const i = rows.findIndex((r) => r[key] === (item as T)[key]);
        if (i >= 0) {
          rows[i] = { ...rows[i], ...item, id: rows[i].id };
          updated++;
        } else {
          rows.unshift({ ...item, id: item.id ?? newId(prefix) } as T);
          created++;
        }
      }
      return wait({ created, updated });
    },
  };
}
