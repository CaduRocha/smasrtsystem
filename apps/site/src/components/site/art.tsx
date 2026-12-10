import { SS27Logo } from "./SS27Logo";

/** Ilustrações do site (SVG próprio, sem fotos): cubos isométricos, palco e pavilhão. */

function Cube({ x, y, s, top, left, right }: { x: number; y: number; s: number; top: string; left: string; right: string }) {
  const h = s * 0.577;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M0 0 L${s} ${-h} L${2 * s} 0 L${s} ${h}Z`} fill={top} />
      <path d={`M0 0 L${s} ${h} L${s} ${h + s * 1.15} L0 ${s * 1.15}Z`} fill={left} />
      <path d={`M${2 * s} 0 L${s} ${h} L${s} ${h + s * 1.15} L${2 * s} ${s * 1.15}Z`} fill={right} />
    </g>
  );
}

const TEAL = ["#5de8d3", "#2fb7a3", "#1d8f80"];
const PURP = ["#8b5cff", "#5d1fd6", "#3a0f94"];
const NAVY = ["#2c2380", "#1a1460", "#120b4a"];

/** Pilha de cubos (assinatura visual do site atual). */
export function Cubes({ className }: { className?: string }) {
  const c = (p: string[]) => ({ top: p[0], left: p[1], right: p[2] });
  return (
    <svg viewBox="0 0 400 420" className={className} aria-hidden="true">
      <Cube x={150} y={90} s={60} {...c(PURP)} />
      <Cube x={240} y={150} s={50} {...c(TEAL)} />
      <Cube x={80} y={200} s={48} {...c(NAVY)} />
      <Cube x={190} y={250} s={64} {...c(TEAL)} />
      <Cube x={40} y={310} s={36} {...c(PURP)} />
      <Cube x={300} y={290} s={34} {...c(PURP)} />
      <Cube x={290} y={40} s={24} {...c(TEAL)} />
    </svg>
  );
}

/** Palco da Plenária visto da plateia: três telões, luzes e público. */
export function HeroStage() {
  const heads = [];
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 34; i++) {
      const x = i * 46 + (row % 2) * 23 - 20;
      const y = 700 + row * 34;
      const r = 14 + row * 2.4;
      heads.push(<circle key={`${row}-${i}`} cx={x} cy={y} r={r} fill={row > 2 ? "#08061f" : "#110c3c"} />);
      heads.push(<rect key={`b${row}-${i}`} x={x - r * 1.5} y={y + r * 0.6} width={r * 3} height={60} rx={r} fill={row > 2 ? "#08061f" : "#110c3c"} />);
    }
  }
  const screen = (x: number, w: number, big?: boolean) => (
    <g>
      <rect x={x} y={big ? 250 : 290} width={w} height={big ? 200 : 140} rx={6} fill="url(#scr)" />
      <rect x={x} y={big ? 250 : 290} width={w} height={big ? 200 : 140} rx={6} fill="none" stroke="#9b7bff" strokeOpacity="0.5" />
      <SS27Logo title="" x={x + w * 0.1} y={(big ? 250 : 290) + (big ? 200 : 140) / 2 - (w * 0.8 * 0.26) / 2} width={w * 0.8} height={w * 0.8 * 0.26} />
    </g>
  );
  return (
    <svg viewBox="0 0 1500 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="scr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4b12b8" /><stop offset="1" stopColor="#1a0d66" /></linearGradient>
        <radialGradient id="spot" cx="0.5" cy="0" r="0.8"><stop offset="0" stopColor="#7c4dff" stopOpacity="0.55" /><stop offset="1" stopColor="#7c4dff" stopOpacity="0" /></radialGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity="0.22" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></linearGradient>
        <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d0a3a" stopOpacity="0" /><stop offset="1" stopColor="#0d0a3a" /></linearGradient>
      </defs>
      <ellipse cx="750" cy="200" rx="900" ry="420" fill="url(#spot)" />
      {[200, 480, 760, 1040, 1320].map((x, i) => <path key={x} d={`M${x} 90 L${x - 120 + i * 20} 640 L${x + 120 + i * 20} 640Z`} fill="url(#beam)" />)}
      {[150, 300, 450, 600, 750, 900, 1050, 1200, 1350].map((x) => <circle key={x} cx={x} cy={90} r={6} fill="#fff" opacity="0.8" />)}
      <rect x="0" y="86" width="1500" height="8" fill="#1d1660" />
      {screen(590, 320, true)}
      {screen(990, 260)}
      <rect x="160" y="520" width="1180" height="26" rx="4" fill="#1a1460" />
      <rect x="160" y="546" width="1180" height="60" fill="#120d4d" />
      {heads}
      <rect x="0" y="560" width="1500" height="340" fill="url(#floor)" />
    </svg>
  );
}

/** Pavilhão de eventos com morros ao fundo (ilustrativo, não é foto do local). */
export function VenueArt() {
  return (
    <svg viewBox="0 0 600 450" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Ilustração do pavilhão de eventos">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fd2ff" /><stop offset="1" stopColor="#dff5ff" /></linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7ad7ff" /><stop offset="1" stopColor="#2b7fc4" /></linearGradient>
      </defs>
      <rect width="600" height="450" fill="url(#sky)" />
      <path d="M0 250 Q80 150 160 210 Q220 120 300 200 Q360 90 440 190 Q520 140 600 210 L600 300 L0 300Z" fill="#3f8f6c" opacity="0.65" />
      <path d="M380 210 Q430 60 470 120 Q500 160 520 230 L380 260Z" fill="#2f6f53" />
      <rect x="40" y="200" width="300" height="140" fill="#e9eef5" />
      <rect x="40" y="200" width="300" height="20" fill="#cfd8e4" />
      {Array.from({ length: 10 }).map((_, i) => <rect key={i} x={50 + i * 29} y={232} width={22} height={96} fill="url(#glass)" opacity={0.9} />)}
      <rect x="330" y="230" width="230" height="110" fill="#f6f8fb" />
      <path d="M330 230 L445 196 L560 230Z" fill="#d8e0ea" />
      {Array.from({ length: 6 }).map((_, i) => <rect key={i} x={344 + i * 36} y={252} width={26} height={70} fill="url(#glass)" opacity={0.85} />)}
      <rect x="0" y="340" width="600" height="110" fill="#7c8597" />
      <rect x="0" y="350" width="600" height="8" fill="#ffffff" opacity="0.5" />
      {[60, 150, 250, 470, 540].map((x) => <g key={x}><rect x={x} y={300} width={6} height={50} fill="#5a4630" /><circle cx={x + 3} cy={292} r={20} fill="#2e9b6a" /></g>)}
      <rect x="110" y="388" width="110" height="10" rx="5" fill="#fff" opacity="0.7" />
      <rect x="300" y="404" width="160" height="10" rx="5" fill="#fff" opacity="0.7" />
    </svg>
  );
}
