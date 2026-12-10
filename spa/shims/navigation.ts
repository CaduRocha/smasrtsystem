/** Shim de next/navigation para a versão de página única (rotas no hash, ex.: #palestrantes, #usuarios-perfis). */
import { useSyncExternalStore } from "react";

export const toHash = (path: string) => {
  const [p] = path.split("#");
  const name = p.replace(/^\/|\/$/g, "").replace(/\//g, "-");
  return "#" + (name || "inicio");
};
/** Segmentos de rota que têm hífen no nome (o hífen no hash também separa segmentos). */
const HYPHENATED = ["seja-palestrante"];
export const fromHash = (hash: string) => {
  let n = hash.replace(/^#/, "");
  if (!n || n === "inicio") return "/";
  // rota dinâmica: o slug do palestrante tem hífens
  if (n.startsWith("palestrante-")) return "/palestrante/" + n.slice("palestrante-".length);
  HYPHENATED.forEach((seg, i) => { n = n.split(seg).join(`\u0000${i}\u0000`); });
  let path = "/" + n.replace(/-/g, "/");
  HYPHENATED.forEach((seg, i) => { path = path.split(`\u0000${i}\u0000`).join(seg); });
  return path;
};
const subscribe = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };
export function usePathname() {
  return useSyncExternalStore(subscribe, () => fromHash(location.hash), () => "/");
}
export function navigate(href: string) {
  const [, anchor] = href.split("#");
  const h = toHash(href);
  if (location.hash !== h) location.hash = h;
  else window.dispatchEvent(new HashChangeEvent("hashchange"));
  setTimeout(() => {
    const el = anchor ? document.getElementById(anchor) : null;
    if (el) el.scrollIntoView({ behavior: "smooth" }); else window.scrollTo(0, 0);
  }, 60);
}
export function useRouter() {
  return { push: navigate, replace: navigate, back: () => history.back(), refresh: () => {}, prefetch: () => {} };
}
export function useSearchParams() { return new URLSearchParams(); }
