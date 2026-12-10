"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ID } from "./data/types";
import type { Query, Repository } from "./data/source";

/**
 * Hook de coleção usado pelas telas do backoffice.
 * Fala só com a interface Repository, então funciona igual com o mock e com o Supabase.
 * Atualização otimista: a tela muda na hora e a chamada ao repositório vem em seguida.
 */
export function useCollection<T extends { id: ID }>(repo: Repository<T>, where?: Query<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(where ?? {});
  const whereRef = useRef(where);
  whereRef.current = where;

  const reload = useCallback(async () => {
    setLoading(true);
    const rows = await repo.list(whereRef.current);
    setItems(rows);
    setLoading(false);
  }, [repo]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    repo.list(whereRef.current).then((rows) => {
      if (alive) {
        setItems(rows);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [repo, key]);

  const create = useCallback(
    async (input: Omit<T, "id">) => {
      const row = await repo.create(input);
      setItems((prev) => [row, ...prev]);
      return row;
    },
    [repo],
  );
  const update = useCallback(
    async (id: ID, patch: Partial<T>) => {
      setItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
      return repo.update(id, patch);
    },
    [repo],
  );
  const remove = useCallback(
    async (id: ID) => {
      setItems((prev) => prev.filter((r) => r.id !== id));
      await repo.remove(id);
    },
    [repo],
  );

  return { items, loading, create, update, remove, reload, setItems };
}
