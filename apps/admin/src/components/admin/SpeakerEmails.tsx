"use client";
import { useState } from "react";
import type { Speaker } from "@/lib/data/types";
import { IS_MOCK } from "@/lib/data";
import { Button, Tag } from "@/components/ds/primitives";
import { ConfirmDialog, useToast } from "@/components/ds/overlays";
import { Icon } from "@/components/ds/Icon";
import { EMAIL_LABEL, EMAIL_SUBJECT, activeCoupons, emailState, speakerLink, type SpeakerEmailKind } from "@/lib/speaker-email";

const STEPS: { kind: SpeakerEmailKind; help: string }[] = [
  { kind: "kit", help: "Avisa que a presença está confirmada e leva o endereço público com as artes para divulgar." },
  { kind: "cupons", help: "Leva os cupons já ativos na Sympla: a cortesia do palestrante e o desconto para os amigos." },
];
const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Os dois e-mails do palestrante, em ordem, cada um com o que falta ou quando foi enviado. */
export function SpeakerEmails({ speaker, canSend, userName, onSent }: {
  speaker: Speaker; canSend: boolean; userName: string; onSent: (emails: NonNullable<Speaker["emails"]>) => void;
}) {
  const toast = useToast();
  const [ask, setAsk] = useState<SpeakerEmailKind | null>(null);
  const [busy, setBusy] = useState<SpeakerEmailKind | null>(null);
  const link = speakerLink(speaker);

  const send = async (kind: SpeakerEmailKind) => {
    setBusy(kind);
    try {
      if (IS_MOCK) {
        onSent({ ...speaker.emails, [kind]: { at: new Date().toISOString(), by: userName, to: speaker.email, codes: activeCoupons(speaker).map((c) => c.code) } });
      } else {
        const res = await fetch(`/api/speakers/${speaker.id}/email`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
        const body = (await res.json().catch(() => null)) as { error?: string; warning?: string; emails?: NonNullable<Speaker["emails"]> } | null;
        if (!res.ok || !body?.emails) throw new Error(body?.error ?? `O e-mail não saiu (erro ${res.status}).`);
        onSent(body.emails);
        if (body.warning) return toast(body.warning, { icon: "warning" });
      }
      toast(`${EMAIL_LABEL[kind]} enviado para ${speaker.email}.`, { icon: "paper-plane-tilt" });
    } catch (e) {
      toast(e instanceof Error ? e.message : "O e-mail não saiu.", { icon: "warning-circle" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="stack" style={{ gap: "var(--space-300)" }}>
      <h3 className="ds-text-backoffice-heading-sm">E-mails para o palestrante</h3>
      {STEPS.map(({ kind, help }, i) => {
        const { state, falta } = emailState(speaker, kind);
        const sent = speaker.emails?.[kind];
        return (
          <div className="cpn" key={kind}>
            <div className="cpn__h">
              <span className="cpn__ic"><Icon name={kind === "kit" ? "envelope-simple" : "ticket"} /></span>
              <b className="ds-text-backoffice-label-md grow">{i + 1}. {EMAIL_LABEL[kind]}</b>
              {state === "bloqueado" ? <Tag tone="neutral" icon="lock-simple">Aguardando</Tag>
                : state === "pronto" ? <Tag tone="info">Pronto para enviar</Tag>
                : state === "desatualizado" ? <Tag tone="caution">Há cupom novo</Tag>
                : <Tag tone="success">Enviado</Tag>}
            </div>
            <span className="ds-text-backoffice-body-sm muted">{help}</span>
            {falta && <span className="ds-text-backoffice-body-sm cpn__warn"><Icon name="info" size={16} />Para liberar: {falta}</span>}
            {sent && <span className="ds-text-backoffice-body-sm muted">Último envio em {when(sent.at)}, por {sent.by}, para {sent.to}.</span>}
            {canSend && state !== "bloqueado" && (
              <div className="cpn__acts">
                <Button variant={state === "enviado" ? "tertiary" : "primary"} size="sm" icon="paper-plane-tilt" loading={busy === kind} disabled={!!busy} onClick={() => setAsk(kind)}>
                  {state === "enviado" ? "Enviar de novo" : "Enviar e-mail"}
                </Button>
              </div>
            )}
          </div>
        );
      })}
      <ConfirmDialog open={!!ask} onClose={() => setAsk(null)} danger={false} confirmLabel="Enviar" title={ask ? `Enviar “${EMAIL_LABEL[ask]}”?` : ""}
        text={ask && <>
          Para <b>{speaker.email}</b>, com o assunto “{EMAIL_SUBJECT[ask]}”.<br />
          {ask === "cupons" && <>Cupons incluídos: <b>{activeCoupons(speaker).map((c) => c.code).join(", ")}</b>.<br /></>}
          Link enviado: <span style={{ wordBreak: "break-all" }}>{link}</span>
          {/localhost|127\.0\.0\.1/.test(link) && <><br /><b>Atenção:</b> este link só abre no seu computador. Envie pelo site publicado.</>}
        </>}
        onConfirm={() => { if (ask) send(ask); }} />
    </section>
  );
}
