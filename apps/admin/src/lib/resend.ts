const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** Lista de destinatários limpa e sem repetição, ou o erro a mostrar. Até 10 por envio. */
export function parseRecipients(list: unknown): { to: string[] } | { error: string } {
  const to = [...new Set((Array.isArray(list) ? list : []).map((x) => (typeof x === "string" ? x.slice(0, 200) : "").trim().toLowerCase()).filter(Boolean))];
  if (!to.length) return { error: "Informe o destinatário." };
  if (to.length > 10) return { error: "No máximo 10 destinatários por envio." };
  const bad = to.find((x) => !EMAIL.test(x));
  return bad ? { error: `E-mail inválido: ${bad}` } : { to };
}

/** Envio pelo Resend (só no servidor). Devolve a mensagem de erro em português, ou null se saiu. */
export type ResendMail = {
  to: string[]; subject: string; html: string; text: string; replyTo?: string;
  attachments?: { filename: string; content: string }[];
};

export async function sendResend(mail: ResendMail): Promise<{ error: string; status: number } | null> {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return { error: "Envio não configurado: cadastre RESEND_API_KEY e EMAIL_FROM no servidor.", status: 501 };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to: mail.to, subject: mail.subject, html: mail.html, text: mail.text,
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      ...(mail.attachments?.length ? { attachments: mail.attachments } : {}),
    }),
  }).catch(() => null);
  if (res?.ok) return null;
  const detail = res ? ((await res.json().catch(() => null)) as { message?: string } | null)?.message : "sem resposta do Resend";
  return { error: res?.status === 429 ? "Limite de envio do Resend atingido. Tente mais tarde." : `O e-mail não saiu: ${detail ?? res?.status}`, status: 502 };
}
