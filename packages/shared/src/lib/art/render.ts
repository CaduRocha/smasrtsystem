/**
 * Gerador automático das artes de divulgação do palestrante (PRD 7.4).
 * A partir da foto, monta no navegador (canvas) as 3 peças com a identidade SmartSummit 2027:
 * fundo navy #000049, brilho roxo #4E008E, verde #40C1AC só em destaques, logo oficial, Lexend.
 * O mesmo código roda no backoffice (gerar, revisar, baixar) e no link público do palestrante.
 * Fase funcional: a mesma função roda num job (Edge Function + canvas) e salva PNG no Storage.
 */
import { LOGO_SVG } from "./logo-svg";

export type ArtKind = "site" | "feed" | "stories";
export const ART_SIZES: Record<ArtKind, [number, number]> = { site: [1200, 1200], feed: [1080, 1350], stories: [1080, 1920] };
export interface ArtInput {
  kind: ArtKind;
  name: string;
  role: string;
  company: string;
  category: string; // Top Speaker · Palestrante · Mediador
  talk?: string; // título da palestra (opcional)
  photo: string; // URL da foto (object URL, data URL ou Storage)
}

const NAVY = "#000049", PURPLE = "#4E008E", GREEN = "#40C1AC", WHITE = "#FFFFFF";
const FONT = "Lexend, 'Lexend Exa', 'IBM Plex Sans', system-ui, sans-serif";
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
const logoSrc = () => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(LOGO_SVG);
let fontsReady: Promise<unknown> | null = null;
const ensureFonts = () => (fontsReady ??= typeof document !== "undefined" && document.fonts
  ? Promise.all(["700", "500", "400"].map((w) => document.fonts.load(`${w} 40px Lexend`).catch(() => undefined)))
  : Promise.resolve());

/** Quebra o texto em linhas que caibam na largura; reduz a fonte até caber no número de linhas. */
function fit(g: CanvasRenderingContext2D, text: string, weight: number, size: number, maxW: number, maxLines: number, min = size * 0.6) {
  for (let s = size; s >= min; s -= 2) {
    g.font = `${weight} ${s}px ${FONT}`;
    const words = text.split(/\s+/);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (g.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (lines.length <= maxLines && lines.every((l) => g.measureText(l).width <= maxW)) return { size: s, lines };
  }
  g.font = `${weight} ${min}px ${FONT}`;
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) { const t = cur ? `${cur} ${w}` : w; if (g.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; } }
  if (cur) lines.push(cur);
  const out = lines.slice(0, maxLines);
  if (lines.length > maxLines) out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, "…");
  return { size: min, lines: out };
}
function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
/** Foto em "cover" dentro de um retângulo arredondado, com moldura verde deslocada (seta/assinatura da marca). */
function photoCard(g: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, w: number, h: number, r: number) {
  const off = Math.round(w * 0.045);
  g.save(); g.strokeStyle = GREEN; g.lineWidth = Math.max(4, w * 0.012); rr(g, x + off, y + off, w, h, r); g.stroke(); g.restore();
  g.save(); rr(g, x, y, w, h, r); g.clip();
  g.fillStyle = PURPLE; g.fillRect(x, y, w, h);
  if (img) {
    const s = Math.max(w / img.width, h / img.height);
    const iw = img.width * s, ih = img.height * s;
    g.drawImage(img, x + (w - iw) / 2, y + (h - ih) * 0.3, iw, ih);
  }
  const shade = g.createLinearGradient(0, y + h * 0.7, 0, y + h);
  shade.addColorStop(0, "rgba(0,0,73,0)"); shade.addColorStop(1, "rgba(0,0,73,.45)");
  g.fillStyle = shade; g.fillRect(x, y, w, h);
  g.restore();
}
function pill(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  g.font = `700 ${size}px ${FONT}`;
  const label = text.toUpperCase();
  const tw = g.measureText(label).width, ph = size * 1.9, pw = tw + size * 1.6;
  g.fillStyle = GREEN; rr(g, x, y, pw, ph, ph / 2); g.fill();
  g.fillStyle = NAVY; g.textBaseline = "middle"; g.fillText(label, x + size * 0.8, y + ph / 2 + 1); g.textBaseline = "alphabetic";
  return ph;
}
function background(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = NAVY; g.fillRect(0, 0, w, h);
  const glow = g.createRadialGradient(w * 0.95, h * 0.05, 0, w * 0.95, h * 0.05, Math.max(w, h) * 0.85);
  glow.addColorStop(0, "rgba(78,0,142,.95)"); glow.addColorStop(0.55, "rgba(78,0,142,.35)"); glow.addColorStop(1, "rgba(78,0,142,0)");
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  // faixas diagonais discretas (movimento)
  g.save(); g.globalAlpha = 0.07; g.strokeStyle = WHITE; g.lineWidth = w * 0.004;
  for (let i = -4; i < 10; i++) { g.beginPath(); g.moveTo(i * w * 0.16, h); g.lineTo(i * w * 0.16 + h * 0.55, 0); g.stroke(); }
  g.restore();
}

/** Desenha a arte. `scale` < 1 gera miniaturas leves para as listas. */
export async function renderArt(input: ArtInput, scale = 1): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const [W, H] = ART_SIZES[input.kind];
  const c = document.createElement("canvas");
  c.width = Math.round(W * scale); c.height = Math.round(H * scale);
  const g = c.getContext("2d")!;
  g.scale(scale, scale);
  const [photo, logo] = await Promise.all([loadImage(input.photo), loadImage(logoSrc())]);
  background(g, W, H);
  const m = W * 0.074; // margem
  const logoW = input.kind === "stories" ? W * 0.5 : W * 0.38;
  const logoH = logo ? logoW * (logo.height / logo.width || 373.84 / 1440) : 0;
  const top = input.kind === "stories" ? H * 0.07 : m;
  if (logo) g.drawImage(logo, m, top, logoW, logoH);
  const role = [input.role, input.company].filter(Boolean).join(" · ");
  const footer = "4 e 5 de março de 2027 · ExpoRio · Rio de Janeiro";

  if (input.kind === "site") {
    // quadrado: foto à direita, texto à esquerda
    const pw = W * 0.44, ph = H * 0.56, px = W - m - pw - W * 0.03, py = H * 0.24;
    photoCard(g, photo, px, py, pw, ph, W * 0.03);
    const tx = m, tw = px - m - W * 0.05;
    let y = H * 0.3;
    y += pill(g, input.category, tx, y, W * 0.02) + H * 0.04;
    const n = fit(g, input.name, 700, W * 0.06, tw, 3);
    g.fillStyle = WHITE; g.font = `700 ${n.size}px ${FONT}`;
    n.lines.forEach((l) => { y += n.size * 1.08; g.fillText(l, tx, y); });
    const r = fit(g, role, 400, W * 0.026, tw, 3);
    g.fillStyle = "rgba(255,255,255,.78)"; g.font = `400 ${r.size}px ${FONT}`;
    y += H * 0.025;
    r.lines.forEach((l) => { y += r.size * 1.35; g.fillText(l, tx, y); });
    if (input.talk) {
      const t = fit(g, `“${input.talk}”`, 500, W * 0.024, tw, 3);
      g.fillStyle = GREEN; g.font = `500 ${t.size}px ${FONT}`; y += H * 0.03;
      t.lines.forEach((l) => { y += t.size * 1.35; g.fillText(l, tx, y); });
    }
  } else {
    // feed / stories: foto grande no centro, texto embaixo
    const story = input.kind === "stories";
    const pw = W - m * 2 - W * 0.045, ph = story ? H * 0.46 : H * 0.4;
    const py = top + logoH + (story ? H * 0.05 : H * 0.045);
    photoCard(g, photo, m, py, pw, ph, W * 0.035);
    const ph2 = pill(g, input.category, m + W * 0.035, py + ph - W * 0.035 - W * 0.022 * 1.9, W * 0.022);
    void ph2;
    let y = py + ph + W * 0.045 + (story ? H * 0.055 : H * 0.075);
    const n = fit(g, input.name, 700, W * (story ? 0.085 : 0.075), W - m * 2, 2);
    g.fillStyle = WHITE; g.font = `700 ${n.size}px ${FONT}`;
    n.lines.forEach((l, i) => { if (i) y += n.size * 1.05; g.fillText(l, m, y); });
    const r = fit(g, role, 400, W * 0.036, W - m * 2, 2);
    g.fillStyle = "rgba(255,255,255,.8)"; g.font = `400 ${r.size}px ${FONT}`;
    r.lines.forEach((l) => { y += r.size * 1.45; g.fillText(l, m, y); });
    if (input.talk) {
      const t = fit(g, `“${input.talk}”`, 500, W * 0.032, W - m * 2, story ? 3 : 2);
      g.fillStyle = GREEN; g.font = `500 ${t.size}px ${FONT}`; y += H * 0.012;
      t.lines.forEach((l) => { y += t.size * 1.4; g.fillText(l, m, y); });
    }
  }
  // rodapé: data e local, com traço verde
  const fy = input.kind === "stories" ? H - H * 0.075 : H - m;
  g.fillStyle = GREEN; g.fillRect(m, fy - W * 0.045, W * 0.08, Math.max(4, W * 0.006));
  g.fillStyle = WHITE; g.font = `500 ${W * (input.kind === "site" ? 0.022 : 0.03)}px ${FONT}`;
  g.fillText(footer, m, fy);
  g.fillStyle = "rgba(255,255,255,.6)"; g.font = `400 ${W * 0.022}px ${FONT}`;
  const site = "smartsummit.com.br";
  g.fillText(site, W - m - g.measureText(site).width, input.kind === "stories" ? fy - W * 0.09 : top + logoH * 0.62);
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
