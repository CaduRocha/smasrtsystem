"use client";
import { useEffect, useState } from "react";
import { IS_MOCK } from "@/lib/data";
import { getSupabase } from "@/lib/data/supabase/client";
import { Alert, Button, Toggle } from "@/components/ds/primitives";
import { Modal, useToast } from "@/components/ds/overlays";
import { TextArea, TextField } from "@/components/ds/fields";
import { EVENT_ID, useAdmin } from "@/components/admin/AdminContext";

type Schedule = { enabled: boolean; recipients: string; eventLabel: string; note: string; lastRunAt: string | null; lastStatus: string };
type Row = { enabled: boolean; recipients: string[]; event_label: string; note: string; last_run_at: string | null; last_status: string };
const BLANK = (email = ""): Schedule => ({ enabled: false, recipients: email, eventLabel: "Bloco 3", note: "", lastRunAt: null, lastStatus: "" });
const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const split = (v: string) => [...new Set(v.split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];

/**
 * Envio diário do resumo de vendas às 06:30: o botão mostra se está ligado; a janela liga, pausa e testa.
 * O disparo é do agendador no Supabase (pg_cron); aqui só fica a agenda (tabela sales_report_schedules).
 */
export function SalesSchedule() {
  const toast = useToast();
  const { event, user, can } = useAdmin();
  const eventId = event?.id ?? EVENT_ID;
  const canEdit = can("ingressos", "editar");
  const [saved, setSaved] = useState<Schedule | null>(null);
  const [edit, setEdit] = useState<Schedule | null>(null);
  const [busy, setBusy] = useState<"save" | "test" | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (IS_MOCK || !eventId) return;
    void getSupabase().from("sales_report_schedules").select("enabled, recipients, event_label, note, last_run_at, last_status").eq("event_id", eventId).maybeSingle()
      .then(({ data }) => {
        const r = data as Row | null;
        setSaved(r ? { enabled: r.enabled, recipients: r.recipients.join(", "), eventLabel: r.event_label, note: r.note, lastRunAt: r.last_run_at, lastStatus: r.last_status } : null);
      });
  }, [eventId]);

  const open = () => { setError(undefined); setEdit(saved ?? BLANK(user?.email)); };

  const save = async (s: Schedule): Promise<boolean> => {
    const to = split(s.recipients);
    if (s.enabled && !to.length) { setError("Informe ao menos um e-mail para ligar o envio."); return false; }
    const bad = to.find((x) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
    if (bad) { setError(`E-mail inválido: ${bad}`); return false; }
    if (to.length > 10) { setError("No máximo 10 destinatários."); return false; }
    if (IS_MOCK) { setSaved(s); return true; }
    const { error: e } = await getSupabase().from("sales_report_schedules").upsert({
      event_id: eventId, enabled: s.enabled, recipients: to, event_label: s.eventLabel.trim(), note: s.note.trim(),
      updated_by: user?.name ?? "", updated_at: new Date().toISOString(),
    }, { onConflict: "event_id" });
    if (e) { setError(/relation|does not exist|schema cache/i.test(e.message) ? "Falta aplicar a migração do envio diário no banco." : e.message); return false; }
    setSaved({ ...s, recipients: to.join(", ") });
    return true;
  };

  const onSave = async () => {
    if (!edit) return;
    setBusy("save"); setError(undefined);
    if (await save(edit)) {
      toast(edit.enabled ? "Envio diário ligado: todo dia às 06:30." : "Envio diário pausado.", { icon: edit.enabled ? "clock" : "clock-counter-clockwise" });
      setEdit(null);
    }
    setBusy(null);
  };

  /** Salva e roda agora, mesmo pausado: sincroniza a Sympla e envia para os destinatários. */
  const onTest = async () => {
    if (!edit) return;
    setBusy("test"); setError(undefined);
    try {
      if (!(await save(edit))) return;
      if (IS_MOCK) { toast("Modo demonstração: nada foi enviado."); return; }
      const res = await fetch("/api/cron/sales-report", { method: "POST" });
      const body = (await res.json().catch(() => null)) as { error?: string; results?: { status: string }[] } | null;
      if (!res.ok) throw new Error(body?.error ?? `Erro ${res.status}`);
      const status = body?.results?.[0]?.status ?? "Enviado.";
      setSaved((v) => v && { ...v, lastRunAt: new Date().toISOString(), lastStatus: `${status} (teste manual)` });
      setEdit((v) => v && { ...v, lastRunAt: new Date().toISOString(), lastStatus: `${status} (teste manual)` });
      toast(status, { icon: "paper-plane-tilt" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const on = !!saved?.enabled;
  return (
    <>
      <Button className="hide-sm" icon={on ? "clock" : "clock-counter-clockwise"} onClick={open}>{on ? "Envio diário: ligado" : "Envio diário: pausado"}</Button>
      <Modal open={!!edit} onClose={() => !busy && setEdit(null)} title="Envio diário do resumo de vendas"
        footer={<>
          {canEdit && <Button variant="tertiary" icon="paper-plane-tilt" className="grow" loading={busy === "test"} disabled={!!busy} onClick={() => void onTest()}>Testar agora</Button>}
          <Button variant="tertiary" disabled={!!busy} onClick={() => setEdit(null)}>{canEdit ? "Cancelar" : "Fechar"}</Button>
          {canEdit && <Button variant="primary" loading={busy === "save"} disabled={!!busy} onClick={() => void onSave()}>Salvar</Button>}
        </>}>
        {edit && <>
          <p>Todo dia às <b>06:30</b> (horário de Brasília), o sistema sincroniza a Sympla e envia o resumo de vendas, com as frentes Evento e Festa de 10 anos.</p>
          <Toggle checked={edit.enabled} onChange={(v) => setEdit({ ...edit, enabled: v })} disabled={!canEdit}
            label={edit.enabled ? "Envio diário ligado" : "Envio diário pausado"} description="Desligue para interromper a qualquer momento. A agenda fica salva para religar depois." />
          <TextField label="Destinatários" value={edit.recipients} onChange={(v) => { setEdit({ ...edit, recipients: v }); setError(undefined); }} readOnly={!canEdit} placeholder="nome@empresa.com.br" help="Separe vários e-mails por vírgula (até 10)." error={error} />
          <TextField label="Nome do bloco do evento" optional value={edit.eventLabel} onChange={(v) => setEdit({ ...edit, eventLabel: v })} readOnly={!canEdit} help="Aparece no título da frente do evento, por exemplo “Frente Evento - Bloco 3”." />
          <TextArea label="Mensagem" optional value={edit.note} onChange={(v) => setEdit({ ...edit, note: v })} max={1000} rows={3} help="Vai em todo envio, logo abaixo da saudação. Para quebrar linha, use Enter ou <br>." />
          {edit.lastRunAt
            ? <Alert tone={/^Erro/.test(edit.lastStatus) ? "critical" : "success"} title={`Último envio: ${when(edit.lastRunAt)}`}>{edit.lastStatus}</Alert>
            : <p className="ds-text-backoffice-body-sm muted">Ainda não houve envio automático.</p>}
          {!canEdit && <p className="ds-text-backoffice-body-sm muted">Seu perfil só pode ver esta agenda.</p>}
          {IS_MOCK && <Alert tone="info" title="Modo demonstração">Sem o banco configurado, nada é enviado.</Alert>}
        </>}
      </Modal>
    </>
  );
}
