/**
 * E-mail de resumo de vendas. Feito para o Outlook (motor do Word): só tabelas, `bgcolor` junto do
 * estilo, larguras fixas, sem flex, gradiente ou imagem de fundo. Cantos arredondados são só enfeite.
 */
import { brl, num, pct } from "@/lib/format";
import type { SalesSummary, SummaryFront } from "@/lib/sales-summary";

const FONT = "'Segoe UI',Calibri,Arial,sans-serif";
const INK = "#10104a", MUTED = "#545478", LINE = "#dedeea", NAVY = "#000049", PURPLE = "#4e008e", SOFT = "#f3f3f9";
const ADMIN_URL = "https://admin.smartsummit.com.br";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Quebras de linha da mensagem: `<br>` (também `<br/>` e `<br />`) ou Enter. O resto do texto é escapado. */
const BREAK = /<br\s*\/?>|\r?\n/gi;

/** Metas de receita do evento: a total e a da pré-venda (interna e externa). Zero não aparece. */
export type SalesGoals = { total: number; presale: number };
export type SalesEmailInput = { summary: SalesSummary; syncedAt: string; eventLabel: string; note?: string; goals?: SalesGoals };

/** Big number da meta: a porcentagem grande e, embaixo, quanto foi vendido do valor da meta. */
const goalCard = (label: string, revenue: number, goal: number, width: string) => {
  const p = (revenue / goal) * 100, bar = Math.max(0, Math.min(100, Math.round(p)));
  return `
      <td width="${width}" valign="top" bgcolor="#ffffff" style="background-color:#ffffff;padding:16px;border:2px solid ${PURPLE};font-family:${FONT};">
        <div style="font-size:12px;line-height:16px;color:${MUTED};text-transform:uppercase;letter-spacing:0.5px;">${esc(label)}</div>
        <div style="font-size:34px;line-height:42px;font-weight:bold;color:${PURPLE};">${pct(p)}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 8px;"><tr>
          ${bar > 0 ? `<td width="${bar}%" height="6" bgcolor="${PURPLE}" style="height:6px;line-height:6px;font-size:0;background-color:${PURPLE};">&nbsp;</td>` : ""}
          ${bar < 100 ? `<td height="6" bgcolor="${LINE}" style="height:6px;line-height:6px;font-size:0;background-color:${LINE};">&nbsp;</td>` : ""}
        </tr></table>
        <div style="font-size:13px;line-height:18px;color:${INK};">${brl(revenue)} de <b>${brl(goal)}</b></div>
      </td>`;
};

function goalRow(revenue: number, goals?: SalesGoals) {
  const cards = ([["% da meta total", goals?.total ?? 0], ["% da meta da pré-venda (interna e externa)", goals?.presale ?? 0]] as const).filter(([, g]) => g > 0);
  if (!cards.length) return "";
  const w = `${Math.floor(100 / cards.length)}%`;
  const row = cards.map(([l, g], i) => `${i ? `<td width="12" style="font-size:0;line-height:0;">&nbsp;</td>` : ""}${goalCard(l, revenue, g, w)}`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;"><tr>${row}</tr></table>`;
}

const kpi = (label: string, value: string, width: string) => `
      <td width="${width}" valign="top" bgcolor="${SOFT}" style="background-color:${SOFT};padding:12px 14px;border:1px solid ${LINE};font-family:${FONT};">
        <div style="font-size:12px;line-height:16px;color:${MUTED};">${esc(label)}</div>
        <div style="font-size:22px;line-height:30px;font-weight:bold;color:${INK};">${esc(value)}</div>
      </td>`;

const cell = (v: string, o: { head?: boolean; right?: boolean; w?: number; last?: boolean } = {}) =>
  `<td ${o.w ? `width="${o.w}" ` : ""}align="${o.right ? "right" : "left"}" ${o.head ? `bgcolor="${PURPLE}" ` : ""}style="padding:8px 10px;font-family:${FONT};font-size:13px;line-height:18px;${o.head ? `background-color:${PURPLE};color:#ffffff;font-weight:bold;` : `color:${INK};border-bottom:1px solid ${LINE};`}">${v}</td>`;

function productTable(f: SummaryFront) {
  if (!f.products.length) return `<p style="margin:12px 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${MUTED};">Nenhum produto vendido até agora.</p>`;
  const head = `<tr>${cell("Nome do produto", { head: true })}${cell("Preço", { head: true, right: true, w: 80 })}${cell("Pagos", { head: true, right: true, w: 60 })}${cell("Cortesia", { head: true, right: true, w: 70 })}${cell("Receita", { head: true, right: true, w: 100 })}</tr>`;
  const body = f.products.map((p) => `<tr>${cell(esc(p.name))}${cell(p.price ? brl(p.price) : "—", { right: true })}${cell(num(p.paid), { right: true })}${cell(num(p.free), { right: true })}${cell(brl(p.revenue), { right: true })}</tr>`).join("");
  const total = `<tr>${cell("<b>Total</b>")}${cell("", { right: true })}${cell(`<b>${num(f.products.reduce((a, p) => a + p.paid, 0))}</b>`, { right: true })}${cell(`<b>${num(f.products.reduce((a, p) => a + p.free, 0))}</b>`, { right: true })}${cell(`<b>${brl(f.revenue)}</b>`, { right: true })}</tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;border:1px solid ${LINE};border-collapse:collapse;">${head}${body}${total}</table>`;
}

const section = (title: string, kpis: [string, string][], f: SummaryFront, after = "") => {
  const w = `${Math.floor(100 / kpis.length)}%`;
  const row = kpis.map(([l, v], i) => `${i ? `<td width="8" style="font-size:0;line-height:0;">&nbsp;</td>` : ""}${kpi(l, v, w)}`).join("");
  return `
  <tr><td bgcolor="${NAVY}" style="background-color:${NAVY};padding:10px 24px;font-family:${FONT};font-size:16px;line-height:22px;font-weight:bold;color:#ffffff;">${esc(title)}</td></tr>
  <tr><td style="padding:16px 24px 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${row}</tr></table>
    ${productTable(f)}
    ${after}
  </td></tr>`;
};

export const SALES_EMAIL_SUBJECT = (syncedAt: string) => `Resumo de vendas SmartSummit 2027 · ${syncedAt}`;

export function salesEmail({ summary, syncedAt, eventLabel, note, goals }: SalesEmailInput): { html: string; text: string } {
  const { evento: e, festa: p } = summary;
  const evTitle = `Frente Evento${eventLabel ? ` - ${eventLabel}` : ""}`;
  const evKpis: [string, string][] = [["Ingressos pagos (total)", num(e.paid)], ["Receita bruta", brl(e.revenue)], ["Ticket médio", brl(e.avgTicket)]];
  const paKpis: [string, string][] = [["Ingressos pagos (total)", num(p.paid)], ["Ingressos com cupom", num(p.coupons)], ["Receita bruta", brl(p.revenue)]];

  const html = `<!DOCTYPE html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head>
<meta http-equiv="Content-Type" content="text/html; charset=utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light">
<!--[if mso]><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<title>${esc(SALES_EMAIL_SUBJECT(syncedAt))}</title></head>
<body bgcolor="#f5f5fa" style="margin:0;padding:0;background-color:#f5f5fa;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5fa" style="background-color:#f5f5fa;"><tr><td align="center" style="padding:24px 8px;">
<!--[if mso]><table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:640px;background-color:#ffffff;border:1px solid ${LINE};">
  <tr><td bgcolor="${NAVY}" style="background-color:${NAVY};padding:22px 24px;font-family:${FONT};">
    <div style="font-size:20px;line-height:26px;font-weight:bold;color:#ffffff;">SmartSummit 2027</div>
    <div style="font-size:13px;line-height:18px;color:#40c1ac;">Gerado pelo <a href="${ADMIN_URL}" target="_blank" style="color:#40c1ac;text-decoration:underline;">SmartSystem - Backoffice SS</a> | Resumo de Vendas - Sympla</div>
  </td></tr>
  <tr><td height="3" bgcolor="${PURPLE}" style="height:3px;line-height:3px;font-size:0;background-color:${PURPLE};">&nbsp;</td></tr>
  <tr><td style="padding:20px 24px 4px;font-family:${FONT};font-size:14px;line-height:22px;color:${INK};">
    Segue o resumo das vendas até <b>${esc(syncedAt)}</b>.${note ? `<br>${note.split(BREAK).map(esc).join("<br>")}` : ""}
  </td></tr>
  <tr><td height="12" style="font-size:0;line-height:0;">&nbsp;</td></tr>
  ${section(evTitle, evKpis, e, goalRow(e.revenue, goals))}
  ${section("Festa de 10 Anos", paKpis, p)}
  <tr><td style="padding:16px 24px;border-top:1px solid ${LINE};font-family:${FONT};font-size:12px;line-height:18px;color:#74749a;">Considera só pedidos aprovados. Cortesias são ingressos de valor zero e não entram em “pagos”, nem no ticket médio.</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;

  const lines = (f: SummaryFront) => f.products.map((x) => `  - ${x.name} | ${x.price ? brl(x.price) : "—"} | pagos ${num(x.paid)} | cortesia ${num(x.free)} | ${brl(x.revenue)}`);
  const text = [
    `Gerado pelo SmartSystem - Backoffice SS (${ADMIN_URL}) | Resumo de Vendas - Sympla`, "",
    `Segue o resumo das vendas até ${syncedAt}`, ...(note ? ["", note.replace(BREAK, "\n")] : []), "",
    evTitle, ...evKpis.map(([l, v]) => `${l}: ${v}`), ...lines(e),
    ...(goals?.total ? [`% da meta total: ${pct((e.revenue / goals.total) * 100)} (${brl(e.revenue)} de ${brl(goals.total)})`] : []),
    ...(goals?.presale ? [`% da meta da pré-venda (interna e externa): ${pct((e.revenue / goals.presale) * 100)} (${brl(e.revenue)} de ${brl(goals.presale)})`] : []), "",
    "Festa de 10 Anos", ...paKpis.map(([l, v]) => `${l}: ${v}`), ...lines(p),
  ].join("\n");
  return { html, text };
}
