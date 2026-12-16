"use client";
import { useEffect, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Portrait } from "@/components/art";
import type { AssetKind, Speaker } from "@/lib/data/types";
import { artBlob, artUrl, type ArtInput } from "./render";

const portraitCache = new Map<number, string>();
/** Foto do palestrante; no protótipo, sem foto enviada, usa o retrato ilustrativo. */
export function speakerPhoto(s: Pick<Speaker, "photoUrl" | "photoSeed">) {
  if (s.photoUrl) return s.photoUrl;
  if (!portraitCache.has(s.photoSeed)) {
    const svg = renderToStaticMarkup(<Portrait seed={s.photoSeed} />).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="960" ');
    portraitCache.set(s.photoSeed, "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
  }
  return portraitCache.get(s.photoSeed)!;
}
export const artInput = (s: Speaker, kind: AssetKind, talk?: string): ArtInput =>
  ({ kind, name: s.name, role: s.role, company: s.company, category: s.category, talk, photo: speakerPhoto(s) });

/** Arte gerada (data URL). `scale` menor = miniatura. Vazio enquanto desenha. */
export function useArt(input: ArtInput | null, scale = 0.3) {
  const [url, setUrl] = useState("");
  const key = input ? JSON.stringify(input) : "";
  useEffect(() => {
    if (!input) { setUrl(""); return; }
    let alive = true;
    artUrl(input, scale).then((u) => alive && setUrl(u));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, scale]);
  return url;
}

export const artFileName = (s: Pick<Speaker, "name">, kind: AssetKind) =>
  `smartsummit27-${s.name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-")}-${kind}.png`;

/** Arquivo PNG da arte em tamanho cheio (ou o arquivo enviado), pronto para o menu de compartilhar do celular. */
export async function artFile(input: ArtInput, fileName: string, uploadedUrl?: string) {
  const blob = uploadedUrl ? await (await fetch(uploadedUrl)).blob() : await artBlob(input);
  return new File([blob], fileName, { type: blob.type || "image/png" });
}

/** Baixa a arte em tamanho cheio (ou o arquivo enviado, se houver). */
export async function downloadArt(input: ArtInput, fileName: string, uploadedUrl?: string) {
  const href = uploadedUrl ?? URL.createObjectURL(await artBlob(input));
  const el = document.createElement("a");
  el.href = href; el.download = fileName;
  document.body.appendChild(el); el.click(); el.remove();
}
/** Compartilha a imagem pelo menu nativo do celular (Instagram, WhatsApp…). Retorna false se o aparelho não suporta. */
export async function shareArt(input: ArtInput, fileName: string, text: string, uploadedUrl?: string) {
  try {
    const blob = uploadedUrl ? await (await fetch(uploadedUrl)).blob() : await artBlob(input);
    const file = new File([blob], fileName, { type: "image/png" });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (!nav.share || !nav.canShare?.({ files: [file] })) return false;
    await nav.share({ files: [file], text });
    return true;
  } catch { return false; }
}
