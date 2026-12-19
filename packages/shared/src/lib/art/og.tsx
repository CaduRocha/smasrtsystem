/**
 * Arte do palestrante gerada no SERVIDOR (next/og), para a prévia do link no WhatsApp, LinkedIn e Facebook.
 * Mesmo modelo, mesmas medidas e mesma fonte do render.ts (que roda no navegador com canvas):
 * a prévia do link mostra a mesma arte (feed ou quadrada) que o palestrante baixa no kit.
 */
import { ImageResponse } from "next/og";
import quadradaTpl from "./templates/quadrada.png";
import feedTpl from "./templates/feed.png";
import { LEXEND_EXA_300_TTF_B64, LEXEND_EXA_ASC, LEXEND_EXA_DESC, LEXEND_EXA_UPM, LEXEND_EXA_WIDTHS } from "./fonts/lexend-exa-300-ttf";

// medidas dos modelos em tamanho cheio (iguais às do render.ts)
const FULL = 1080, HOLE_X0 = 157, HOLE_X1 = 925;
const TPL = {
  site: { src: quadradaTpl.src, H: 1080, TOP: 0, HB: 615 },
  feed: { src: feedTpl.src, H: 1350, TOP: 155, HB: 885 },
} as const;
export type OgKind = keyof typeof TPL;
/** Altura da prévia para uma largura `px`, mantendo a proporção do modelo. */
export const ogHeight = (kind: OgKind, px: number) => Math.round(px * TPL[kind].H / FULL);
const TEXT_X = 220, TEXT_W = 530;
const NAME = { size: 51.5, min: 38, lineH: 56, firstBaseline: 95, lines: 2, track: -0.04 };
const ROLE = { size: 26.3, min: 21, lineH: 29.5, gap: 56, lines: 3, track: -0.032 };
const FAMILY = "SS27 Art";

/** Largura do texto em px (avanços da fonte, sem kerning) com espaçamento extra `sp` entre letras. */
const textW = (t: string, size: number, sp: number) => {
  const chars = Array.from(t);
  return chars.reduce((a, c) => a + (LEXEND_EXA_WIDTHS[c] ?? 680), 0) / LEXEND_EXA_UPM * size + sp * Math.max(0, chars.length - 1);
};
/** Mesmo algoritmo do fit() do render.ts: quebra em linhas e reduz a fonte até caber. */
function fit(text: string, size: number, maxW: number, maxLines: number, min: number, track: number) {
  const wrap = (s: number, sp: number) => {
    const lines: string[] = [];
    let cur = "";
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const t = cur ? `${cur} ${w}` : w;
      if (textW(t, s, sp) <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  };
  for (let s = size; s >= min; s -= 1) {
    const sp = s * track, lines = wrap(s, sp);
    if (lines.length <= maxLines && lines.every((l) => textW(l, s, sp) <= maxW)) return { size: s, lines, sp };
  }
  const sp = min * track, lines = wrap(min, sp), out = lines.slice(0, maxLines);
  if (lines.length > maxLines) out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, "…");
  return { size: min, lines: out, sp };
}

/** Largura e altura de um JPEG ou PNG (só o cabeçalho), para recortar a foto igual ao canvas. */
function imageSize(b: Uint8Array): { w: number; h: number; mime: string } | null {
  if (b[0] === 0x89 && b[1] === 0x50) return { w: (b[16] << 24) | (b[17] << 16) | (b[18] << 8) | b[19], h: (b[20] << 24) | (b[21] << 16) | (b[22] << 8) | b[23], mime: "image/png" };
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], mime: "image/jpeg" };
      i += 2 + len;
    }
  }
  return null; // WebP e outros: sem foto na prévia (o modelo aparece com o fundo azul)
}

const toDataUrl = (b: Uint8Array, mime: string) => `data:${mime};base64,${Buffer.from(b).toString("base64")}`;
async function fetchBytes(url: string) {
  try { const r = await fetch(url); return r.ok ? new Uint8Array(await r.arrayBuffer()) : null; } catch { return null; }
}

/**
 * Gera a arte `kind` com `px` de largura (altura proporcional ao modelo).
 * `origin` é o endereço do próprio app (para ler o modelo em /_next/static).
 * Se o marketing enviou a arte editada desse formato no admin (`uploadedUrl`), usa ela.
 */
export async function speakerOgImage({ kind = "feed", name, role, company, photoUrl, uploadedUrl, origin, px = 480 }: {
  kind?: OgKind; name: string; role: string; company: string; photoUrl?: string; uploadedUrl?: string; origin: string; px?: number;
}) {
  const { src, TOP, HB } = TPL[kind];
  const k = px / FULL, ph = ogHeight(kind, px);
  const fonts = [{ name: FAMILY, data: Buffer.from(LEXEND_EXA_300_TTF_B64, "base64"), weight: 300 as const, style: "normal" as const }];
  if (uploadedUrl) {
    return new ImageResponse(
      <div style={{ display: "flex", width: px, height: ph, background: "#000049" }}>
        <img src={uploadedUrl} width={px} height={ph} style={{ width: px, height: ph, objectFit: "cover" }} alt="" />
      </div>,
      { width: px, height: ph, fonts },
    );
  }
  const tplUrl = src.startsWith("http") ? src : origin + src;
  const [tplBytes, photoBytes] = await Promise.all([fetchBytes(tplUrl), photoUrl ? fetchBytes(photoUrl) : Promise.resolve(null)]);

  // foto em "cover" no recorte, um pouco acima do centro (igual ao canvas)
  const hx = HOLE_X0, hy = TOP, hw = HOLE_X1 - HOLE_X0, hh = HB + 1 - TOP;
  let photo: { src: string; x: number; y: number; w: number; h: number } | null = null;
  const dim = photoBytes && imageSize(photoBytes);
  if (photoBytes && dim) {
    const s = Math.max(hw / dim.w, hh / dim.h), iw = dim.w * s, ih = dim.h * s;
    photo = { src: toDataUrl(photoBytes, dim.mime), x: hx + (hw - iw) / 2 - hx, y: hy + (hh - ih) * 0.25 - hy, w: iw, h: ih };
  }

  // textos: cada linha num bloco próprio, posicionado pela linha de base (como o canvas)
  const lineTop = (baseline: number, size: number, lineH: number) => baseline - ((lineH - (LEXEND_EXA_ASC + LEXEND_EXA_DESC) / LEXEND_EXA_UPM * size) / 2 + LEXEND_EXA_ASC / LEXEND_EXA_UPM * size);
  const texts: { t: string; top: number; size: number; lineH: number; sp: number; color: string }[] = [];
  const n = fit(name.trim(), NAME.size, TEXT_W, NAME.lines, NAME.min, NAME.track);
  const nLH = NAME.lineH * (n.size / NAME.size);
  let y = HB + NAME.firstBaseline;
  n.lines.forEach((l, i) => { if (i) y += nLH; texts.push({ t: l, top: lineTop(y, n.size, nLH), size: n.size, lineH: nLH, sp: n.sp, color: "#FFFFFF" }); });
  const roleText = [role, company].map((x) => x?.trim()).filter(Boolean).join(" · ");
  if (roleText) {
    const r = fit(roleText, ROLE.size, TEXT_W, ROLE.lines, ROLE.min, ROLE.track);
    const rLH = ROLE.lineH * (r.size / ROLE.size);
    y += ROLE.gap;
    r.lines.forEach((l, i) => { if (i) y += rLH; texts.push({ t: l, top: lineTop(y, r.size, rLH), size: r.size, lineH: rLH, sp: r.sp, color: "#40C1AC" }); });
  }

  return new ImageResponse(
    <div style={{ display: "flex", position: "relative", width: px, height: ph, background: "#000049", fontFamily: FAMILY }}>
      <div style={{ display: "flex", position: "absolute", left: hx * k, top: hy * k, width: hw * k, height: hh * k, overflow: "hidden", background: "#000049" }}>
        {photo && <img src={photo.src} alt="" width={photo.w * k} height={photo.h * k} style={{ position: "absolute", left: photo.x * k, top: photo.y * k, width: photo.w * k, height: photo.h * k }} />}
      </div>
      {tplBytes && <img src={toDataUrl(tplBytes, "image/png")} alt="" width={px} height={ph} style={{ position: "absolute", left: 0, top: 0, width: px, height: ph }} />}
      {texts.map((x, i) => (
        <div key={i} style={{ display: "flex", position: "absolute", left: TEXT_X * k, top: x.top * k, fontSize: x.size * k, lineHeight: `${x.lineH * k}px`, letterSpacing: x.sp * k, color: x.color, fontWeight: 300, whiteSpace: "nowrap" }}>{x.t}</div>
      ))}
    </div>,
    { width: px, height: ph, fonts },
  );
}
