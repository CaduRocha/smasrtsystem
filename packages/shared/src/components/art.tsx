/**
 * Arte ilustrativa do MOCKUP (sem fotos nem logos reais).
 * - Portrait: retrato abstrato no lugar da foto do palestrante (no Supabase vira photo_url).
 * - SponsorLogo: assinatura tipográfica no lugar do logotipo do patrocinador.
 */
const PALETTES = [
  ["#5b1fd1", "#2a0b78", "#3ccfb6"],
  ["#1d1466", "#4b12b8", "#7f5af0"],
  ["#2b0f7a", "#11094a", "#33d6c0"],
  ["#3c11a6", "#6d3cf0", "#a98bff"],
  ["#0f6b78", "#11094a", "#3ccfb6"],
  ["#4a10a8", "#1a0d5c", "#ff8a5c"],
];
const SKIN = ["#e8b896", "#c98d68", "#a26a4a", "#f1c9a8", "#8a5537", "#d9a07c"];
const HAIR = ["#2a1b12", "#4a2e1c", "#111014", "#6b4a2b", "#1d1d24", "#8a6a4a"];

export function Portrait({ seed, title }: { seed: number; title?: string }) {
  const p = PALETTES[seed % PALETTES.length];
  const skin = SKIN[(seed * 7) % SKIN.length];
  const hair = HAIR[(seed * 5) % HAIR.length];
  const id = `pg${seed}`;
  const long = seed % 3 === 1;
  const shirt = ["#f4f2ff", "#1b1340", "#2f2a55", "#e9fff9", "#3a1f86"][seed % 5];
  return (
    <svg viewBox="0 0 240 240" role="img" aria-label={title ?? "Retrato ilustrativo"} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={p[0]} />
          <stop offset="1" stopColor={p[1]} />
        </linearGradient>
      </defs>
      <rect width="240" height="240" fill={`url(#${id})`} />
      <circle cx={seed % 2 ? 196 : 40} cy="52" r="70" fill={p[2]} opacity="0.18" />
      <path d={seed % 2 ? "M0 170 L80 120 L80 240 L0 240Z" : "M240 160 L170 120 L170 240 L240 240Z"} fill={p[2]} opacity="0.14" />
      {long && <path d="M78 118 Q76 58 120 54 Q166 56 164 118 L170 190 L70 190Z" fill={hair} />}
      <path d="M40 240 Q44 176 120 170 Q196 176 200 240Z" fill={shirt} />
      <path d="M104 160 L136 160 L134 186 Q120 196 106 186Z" fill={skin} />
      <ellipse cx="120" cy="116" rx="40" ry="48" fill={skin} />
      <path d={long ? "M80 112 Q82 64 120 62 Q160 64 160 108 Q140 86 104 92 Q90 98 80 112Z" : "M80 104 Q84 62 122 62 Q158 64 160 104 Q150 84 120 82 Q96 82 80 104Z"} fill={hair} />
      <path d="M104 182 L120 204 L136 182" fill="none" stroke={p[1]} strokeWidth="3" opacity="0.35" />
    </svg>
  );
}

const SYMBOLS = [
  (c: string) => <circle cx="14" cy="16" r="10" fill="none" stroke={c} strokeWidth="4" />,
  (c: string) => <path d="M4 26 L14 6 L24 26Z" fill={c} />,
  (c: string) => <><rect x="4" y="16" width="5" height="10" fill={c} /><rect x="11" y="10" width="5" height="16" fill={c} /><rect x="18" y="4" width="5" height="22" fill={c} /></>,
  (c: string) => <path d="M4 16 Q14 0 24 16 Q14 32 4 16Z" fill={c} />,
  (c: string) => <rect x="5" y="7" width="18" height="18" rx="3" transform="rotate(45 14 16)" fill="none" stroke={c} strokeWidth="4" />,
  (c: string) => <><circle cx="10" cy="16" r="6" fill={c} /><circle cx="20" cy="16" r="6" fill="none" stroke={c} strokeWidth="3" /></>,
];

export function SponsorLogo({ name, style = 0, color = "currentColor" }: { name: string; style?: number; color?: string }) {
  const upper = style % 2 === 0;
  const text = upper ? name.toUpperCase() : name;
  const weight = [700, 500, 800, 600, 400, 700][style % 6];
  const ls = upper ? 1.5 : 0;
  const w = Math.max(120, text.length * (upper ? 10.5 : 9.5) + 40);
  return (
    <svg viewBox={`0 0 ${w} 32`} role="img" aria-label={`${name} (logotipo ilustrativo)`} preserveAspectRatio="xMidYMid meet">
      {SYMBOLS[style % SYMBOLS.length](color)}
      <text x="34" y="22" fill={color} fontFamily="Lexend, 'IBM Plex Sans', sans-serif" fontWeight={weight} fontSize={upper ? 15 : 17} letterSpacing={ls}>
        {text}
      </text>
    </svg>
  );
}
