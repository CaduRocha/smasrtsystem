/**
 * Gerador automático das artes de divulgação do palestrante (PRD 7.4).
 * Usa os modelos oficiais do SmartSummit 2027 (templates/*.png): cada um tem um recorte transparente
 * onde entra a foto do palestrante. Por cima, escreve o nome (branco) e o cargo (verde).
 * O mesmo código roda no backoffice (gerar, baixar) e no link público do palestrante.
 */
import quadradaTpl from "./templates/quadrada.png";
import feedTpl from "./templates/feed.png";
import storiesTpl from "./templates/stories.png";
import { LEXEND_EXA_300_WOFF2 } from "./fonts/lexend-exa-300";

export type ArtKind = "site" | "feed" | "stories";
export const ART_SIZES: Record<ArtKind, [number, number]> = { site: [1080, 1080], feed: [1080, 1350], stories: [1080, 1920] };
export interface ArtInput {
  kind: ArtKind;
  name: string;
  role: string;
  company: string;
  category: string; // Top Speaker · Palestrante · Mediador (o modelo traz "Palestrante confirmado")
  talk?: string; // título da palestra (não vai na arte; mantido para compatibilidade)
  photo: string; // URL da foto (object URL, data URL ou Storage)
}

/**
 * Medidas tiradas dos modelos (px na arte em tamanho cheio).
 * Recorte da foto: x 157–924; o canto inferior direito (x ≥ 770) é coberto pelo próprio modelo.
 * O texto é posicionado a partir da base do recorte (`hb`), igual nas três peças.
 */
const TEMPLATES: Record<ArtKind, { src: string; top: number; hb: number }> = {
  site: { src: quadradaTpl.src, top: 0, hb: 615 },
  feed: { src: feedTpl.src, top: 155, hb: 885 },
  stories: { src: storiesTpl.src, top: 471, hb: 1201 },
};
const HOLE_X0 = 157, HOLE_X1 = 925;
const TEXT_X = 220, TEXT_W = 530; // coluna do texto (antes do bloco roxo da data, em x 767)
// Lexend Exa Light com tracking levemente negativo, como nos modelos (medido: nome −0,04 em, cargo −0,032 em)
const WEIGHT = 300;
const NAME = { size: 51.5, min: 38, lineH: 56, firstBaseline: 95, lines: 2, track: -0.04 };
const ROLE = { size: 26.3, min: 21, lineH: 29.5, gap: 56, lines: 3, track: -0.032 };
const WHITE = "#FFFFFF", GREEN = "#40C1AC", NAVY = "#000049";
const ART_FAMILY = "SS27 Art"; // nome próprio: não depende do CSS do app (a fonte vem embutida)
const FONT = `'${ART_FAMILY}', 'Lexend Exa', Lexend, 'IBM Plex Sans', system-ui, sans-serif`;

const imgCache = new Map<string, Promise<HTMLImageElement | null>>();
export function loadImage(src: string) {
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise((res) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = src;
    }));
  }
  return imgCache.get(src)!;
}
let fontsReady: Promise<unknown> | null = null;
const ensureFonts = () => (fontsReady ??= typeof document !== "undefined" && document.fonts && typeof FontFace !== "undefined"
  ? new FontFace(ART_FAMILY, `url(${LEXEND_EXA_300_WOFF2}) format("woff2")`, { weight: String(WEIGHT) }).load()
    .then((f) => { document.fonts.add(f); }).catch(() => undefined)
  : Promise.resolve());

/** Largura do texto com espaçamento extra entre letras (`sp` px). */
const spacedW = (g: CanvasRenderingContext2D, t: string, sp: number) => g.measureText(t).width + sp * Math.max(0, Array.from(t).length - 1);
/** Escreve letra a letra com espaçamento (canvas.letterSpacing não existe em todos os navegadores). Mantém o kerning. */
function fillSpaced(g: CanvasRenderingContext2D, t: string, x: number, y: number, sp: number) {
  if (!sp) { g.fillText(t, x, y); return; }
  const chars = Array.from(t);
  let prefix = "";
  chars.forEach((ch, i) => { g.fillText(ch, x + g.measureText(prefix).width + i * sp, y); prefix += ch; });
}

/** Quebra o texto em linhas que caibam na largura; reduz a fonte até caber no número de linhas. `track` em em. */
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number, maxLines: number, min = size * 0.6, track = 0) {
  let sp = 0;
  const wrap = () => {
    const lines: string[] = [];
    let cur = "";
    for (const w of text.split(/\s+/).filter(Boolean)) {
      const t = cur ? `${cur} ${w}` : w;
      if (spacedW(g, t, sp) <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  };
  for (let s = size; s >= min; s -= 1) {
    g.font = `${weight} ${s}px ${FONT}`; sp = s * track;
    const lines = wrap();
    if (lines.length <= maxLines && lines.every((l) => spacedW(g, l, sp) <= maxW)) return { size: s, lines, sp };
  }
  g.font = `${weight} ${min}px ${FONT}`; sp = min * track;
  const lines = wrap();
  const out = lines.slice(0, maxLines);
  if (lines.length > maxLines) out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, "…");
  return { size: min, lines: out, sp };
}

/** Desenha a arte. `scale` < 1 gera miniaturas leves para as listas. */
export async function renderArt(input: ArtInput, scale = 1): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const [W, H] = ART_SIZES[input.kind];
  const t = TEMPLATES[input.kind];
  const c = document.createElement("canvas");
  c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const g = c.getContext("2d")!;
  g.scale(scale, scale);
  const [photo, tpl] = await Promise.all([loadImage(input.photo), loadImage(t.src)]);

  // 1. foto em "cover" no recorte (o modelo, por cima, recorta as bordas)
  const hx = HOLE_X0, hy = t.top, hw = HOLE_X1 - HOLE_X0, hh = t.hb + 1 - t.top;
  g.fillStyle = NAVY; g.fillRect(hx, hy, hw, hh);
  if (photo) {
    const s = Math.max(hw / photo.width, hh / photo.height);
    const iw = photo.width * s, ih = photo.height * s;
    g.save(); g.beginPath(); g.rect(hx, hy, hw, hh); g.clip();
    g.drawImage(photo, hx + (hw - iw) / 2, hy + (hh - ih) * 0.25, iw, ih); // um pouco acima do centro: preserva o rosto
    g.restore();
  }
  // 2. modelo oficial
  if (tpl) g.drawImage(tpl, 0, 0, W, H);

  // 3. nome (branco) e cargo (verde)
  const n = fit(g, input.name.trim(), WEIGHT, NAME.size, TEXT_W, NAME.lines, NAME.min, NAME.track);
  g.fillStyle = WHITE; g.font = `${WEIGHT} ${n.size}px ${FONT}`; g.textBaseline = "alphabetic";
  let y = t.hb + NAME.firstBaseline;
  n.lines.forEach((l, i) => { if (i) y += NAME.lineH * (n.size / NAME.size); fillSpaced(g, l, TEXT_X, y, n.sp); });
  const role = [input.role, input.company].map((x) => x?.trim()).filter(Boolean).join(" · ");
  if (role) {
    const r = fit(g, role, WEIGHT, ROLE.size, TEXT_W, ROLE.lines, ROLE.min, ROLE.track);
    g.fillStyle = GREEN; g.font = `${WEIGHT} ${r.size}px ${FONT}`;
    y += ROLE.gap;
    r.lines.forEach((l, i) => { if (i) y += ROLE.lineH * (r.size / ROLE.size); fillSpaced(g, l, TEXT_X, y, r.sp); });
  }
  return c;
}

const urlCache = new Map<string, Promise<string>>();
/** Data URL da arte (com cache por conteúdo, para listas não redesenharem a cada render). */
export function artUrl(input: ArtInput, scale = 1): Promise<string> {
  const key = JSON.stringify([input, scale]);
  if (!urlCache.has(key)) urlCache.set(key, renderArt(input, scale).then((c) => c.toDataURL("image/png")));
  return urlCache.get(key)!;
}
export async function artBlob(input: ArtInput): Promise<Blob> {
  const c = await renderArt(input, 1);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}
