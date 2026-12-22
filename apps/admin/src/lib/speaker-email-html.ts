/** Conteúdo dos e-mails ao palestrante, no mesmo modelo dos e-mails de acesso (supabase/templates). */
import type { Speaker } from "@/lib/data/types";
import { activeCoupons, speakerLink, type SpeakerEmailKind } from "@/lib/speaker-email";

const FONT = "'IBM Plex Sans','Segoe UI',Helvetica,Arial,sans-serif";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function speakerEmail(s: Speaker, kind: SpeakerEmailKind): { html: string; text: string } {
  const link = speakerLink(s);
  const first = s.name.split(" ")[0];
  const coupons = activeCoupons(s);
  const couponTitle = (c: (typeof coupons)[number]) => (c.kind === "free" ? "Sua cortesia (ingresso de palestrante)" : `Para convidar os amigos: ${c.discount}% de desconto`);
  const couponHelp = (c: (typeof coupons)[number]) => (c.kind === "free"
    ? "Uso único e pessoal. Não compartilhe este código."
    : c.maxUses ? `Pode divulgar. Vale até ${c.maxUses} usos.` : "Pode divulgar à vontade.");

  const title = kind === "kit" ? `${first}, sua presença está confirmada` : `${first}, seus cupons estão prontos`;
  const intro = kind === "kit"
    ? "É uma alegria ter você no SmartSummit 2027, dias 4 e 5 de março, no ExpoRio. Preparamos o seu kit de divulgação, com as artes e os botões para compartilhar."
    : "Use os códigos abaixo no momento da compra, na Sympla.";
  const button = kind === "kit" ? "Abrir meu kit de divulgação" : "Abrir minha página";

  const blocks = kind === "cupons" ? coupons.map((c) => `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;border:1px dashed #a7a7c2;border-radius:8px;background-color:#f3f3f9;">
      <tr><td style="padding:16px;font-family:${FONT};">
        <div style="font-size:13px;line-height:20px;color:#545478;">${esc(couponTitle(c))}</div>
        <div style="font-family:'IBM Plex Mono',Consolas,monospace;font-size:22px;line-height:32px;font-weight:600;color:#10104a;">${esc(c.code)}</div>
        <div style="font-size:12px;line-height:18px;color:#74749a;">${esc(couponHelp(c))}</div>
      </td></tr>
    </table>`).join("") : "";

  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background-color:#f5f5fa;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f5fa;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background-color:#ffffff;border:1px solid #dedeea;border-radius:12px;overflow:hidden;">
  <tr><td bgcolor="#000049" style="background-color:#000049;padding:24px 32px;font-family:${FONT};">
    <div style="font-size:20px;line-height:26px;font-weight:600;color:#ffffff;">SmartSummit 2027</div>
    <div style="font-size:13px;line-height:18px;color:#40c1ac;">Palestrantes</div>
  </td></tr>
  <tr><td height="3" bgcolor="#4e008e" style="height:3px;line-height:3px;font-size:0;background-color:#4e008e;background-image:linear-gradient(90deg,#4e008e 0%,#40c1ac 100%);">&nbsp;</td></tr>
  <tr><td style="padding:32px;font-family:${FONT};color:#10104a;">
    <h1 style="margin:0 0 12px;font-size:22px;line-height:30px;font-weight:600;color:#10104a;">${esc(title)}</h1>
    <p style="margin:0 0 24px;font-size:15px;line-height:24px;color:#545478;">${esc(intro)}</p>
    ${blocks}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px;"><tr><td bgcolor="#6408b0" style="border-radius:8px;background-color:#6408b0;">
      <a href="${esc(link)}" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;">${button}</a>
    </td></tr></table>
    <p style="margin:24px 0 4px;font-size:13px;line-height:20px;color:#545478;">Seu endereço público:</p>
    <p style="margin:0;font-size:13px;line-height:20px;word-break:break-all;"><a href="${esc(link)}" style="color:#4e008e;">${esc(link)}</a></p>
  </td></tr>
  <tr><td style="padding:20px 32px;border-top:1px solid #e9e9f2;font-family:${FONT};font-size:12px;line-height:18px;color:#74749a;">Ficou com alguma dúvida? É só responder este e-mail.</td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [title, "", intro, "", ...(kind === "cupons" ? coupons.flatMap((c) => [`${couponTitle(c)}: ${c.code}`, couponHelp(c), ""]) : []), `${button}: ${link}`].join("\n");
  return { html, text };
}
