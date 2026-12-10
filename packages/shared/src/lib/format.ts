/** Formatação pt-BR conforme o DS (seção "Números e valores"). */
const NBSP = " ";

export const brl = (v: number) =>
  `R$${NBSP}${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Abreviado: só para KPI compacto e eixo de gráfico. */
export const brlShort = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `R$${NBSP}${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}${NBSP}mi`;
  if (a >= 1_000) return `R$${NBSP}${(v / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}${NBSP}mil`;
  return a === 0 ? `R$${NBSP}0` : brl(v);
};

export const num = (v: number) => v.toLocaleString("pt-BR");
export const pct = (v: number, digits = 1) => `${v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTHS_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const WEEK = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const parts = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
};
export const dateBR = (iso: string) => {
  if (!iso) return "—";
  const { y, m, d } = parts(iso);
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
};
export const dateShort = (iso: string) => {
  const { m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1]}`;
};
export const dateLong = (iso: string) => {
  const { y, m, d } = parts(iso);
  return `${d} de ${MONTHS_LONG[m - 1]} de ${y}`;
};
export const weekday = (iso: string) => {
  const { y, m, d } = parts(iso);
  return WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
};
export const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[m - 1]}/${String(y).slice(2)}`;
};

export const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
export const fromMin = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);

export const initials = (name: string) =>
  name.split(/\s+/).filter((p) => p.length > 2 || /^[A-Z]/.test(p)).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

/** Data de hoje (America/Sao_Paulo), no formato ISO "AAAA-MM-DD". */
export const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);

export const waLink = (phone: string, text?: string) =>
  `https://wa.me/55${phone.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const maskCpf = (cpf: string) => cpf.replace(/^(\d{3})\.\d{3}\.\d{3}/, "$1.•••.•••");
