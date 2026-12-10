"use client";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { Segmented } from "@/components/ds/primitives";

/** Preferência de tema do backoffice: claro, escuro ou automático (segue o sistema). */
export type ThemePref = "light" | "dark" | "system";
const KEY = "ss27-theme";
const subs = new Set<() => void>();
let pref: ThemePref = "light";
try { const v = localStorage.getItem(KEY); if (v === "light" || v === "dark" || v === "system") pref = v; } catch { /* sem storage */ }
const mq = () => (typeof window !== "undefined" ? window.matchMedia("(prefers-color-scheme: dark)") : null);

export function setThemePref(p: ThemePref) {
  pref = p;
  try { localStorage.setItem(KEY, p); } catch { /* sem storage */ }
  subs.forEach((f) => f());
}
const subscribe = (cb: () => void) => {
  subs.add(cb);
  const m = mq();
  m?.addEventListener("change", cb);
  return () => { subs.delete(cb); m?.removeEventListener("change", cb); };
};
export const useThemePref = () => useSyncExternalStore(subscribe, () => pref, () => "light" as ThemePref);
/** Tema efetivo ("light" | "dark"), já resolvendo o automático. */
export const useTheme = () => {
  const p = useThemePref();
  const sysDark = useSyncExternalStore(subscribe, () => !!mq()?.matches, () => false);
  return p === "system" ? (sysDark ? "dark" : "light") : p;
};

/** Raiz do Design System HubSmart com o tema escolhido (data-ds-theme). */
export function DsRoot({ children }: { children: ReactNode }) {
  const theme = useTheme();
  useEffect(() => { document.documentElement.style.colorScheme = theme; return () => { document.documentElement.style.colorScheme = ""; }; }, [theme]);
  return (
    <div data-ds-produto="hubsmart" data-ds-platform="backoffice" data-ds-brand="smartsummit" data-ds-theme={theme} className="ds-root">
      {children}
    </div>
  );
}

/** Seletor de tema (menu do usuário e login). */
export function ThemeSwitch() {
  const p = useThemePref();
  return (
    <Segmented label="Tema" fit value={p} onChange={setThemePref} items={[
      { value: "light", label: "Claro", icon: "sun" }, { value: "dark", label: "Escuro", icon: "moon" }, { value: "system", label: "Auto", icon: "gear" },
    ]} />
  );
}
