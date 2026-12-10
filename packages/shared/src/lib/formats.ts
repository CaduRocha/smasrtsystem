"use client";
import { useSyncExternalStore } from "react";

/**
 * Formatos de palestra (cadastro dinâmico). PROTÓTIPO: lista em memória compartilhada entre as telas.
 * Fase funcional: tabela talk_formats por edição no Supabase.
 */
let formats: string[] = ["Palestra", "Painel", "Entrevista", "Keynote", "Workshop"];
const subs = new Set<() => void>();
export const addFormat = (name: string) => {
  const n = name.trim();
  if (!n || formats.some((f) => f.toLowerCase() === n.toLowerCase())) return false;
  formats = [...formats, n];
  subs.forEach((f) => f());
  return true;
};
export const useFormats = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => formats, () => formats);
