"use client";
import { Tag, type Tone } from "@/components/ds/primitives";
import type { IconName } from "@/components/ds/Icon";

type Def = { label: string; tone: Tone; icon?: IconName | null };
const MAP: Record<string, Def> = {
  // palestrantes
  "pre-cadastro": { label: "Cadastro recebido", tone: "primary", icon: "user-plus" },
  "em-analise": { label: "Em análise", tone: "caution", icon: "eye" },
  confirmado: { label: "Confirmado", tone: "success" },
  convidado: { label: "Convidado", tone: "info", icon: "paper-plane-tilt" },
  "em-negociacao": { label: "Em negociação", tone: "caution" },
  recusou: { label: "Recusado", tone: "critical" },
  // artes de marketing
  "art-pendente": { label: "Pendente", tone: "neutral", icon: "clock" },
  "art-gerada": { label: "Gerada · publicar", tone: "info", icon: "sparkle" },
  "art-aprovada": { label: "Aprovada", tone: "success" },
  // palestras / sessões
  confirmada: { label: "Confirmada", tone: "success" },
  rascunho: { label: "Rascunho", tone: "neutral", icon: "pencil-simple" },
  cancelada: { label: "Cancelada", tone: "critical" },
  "a-confirmar": { label: "A confirmar", tone: "caution" },
  // patrocinadores
  prospeccao: { label: "Prospecção", tone: "neutral", icon: "magnifying-glass" },
  negociacao: { label: "Em negociação", tone: "caution" },
  "contrato-assinado": { label: "Contrato assinado", tone: "info", icon: "file-text" },
  pago: { label: "Pago", tone: "success" },
  // ingressos
  aprovado: { label: "Aprovado", tone: "success" },
  pendente: { label: "Pendente", tone: "caution" },
  cancelado: { label: "Cancelado", tone: "critical" },
  // camarotes
  disponivel: { label: "Disponível", tone: "neutral", icon: "check" },
  reservado: { label: "Reservado", tone: "caution", icon: "clock" },
  vendido: { label: "Vendido", tone: "success" },
  // eventos
  "vendas-abertas": { label: "Vendas abertas", tone: "success" },
  planejamento: { label: "Planejamento", tone: "info", icon: "pencil-simple" },
  arquivado: { label: "Arquivado", tone: "neutral", icon: "books" },
  // tarefas
  "a-fazer": { label: "A fazer", tone: "neutral", icon: "clock" },
  "em-andamento": { label: "Em andamento", tone: "info", icon: "arrows-clockwise" },
  "em-revisao": { label: "Em revisão", tone: "caution", icon: "eye" },
  concluido: { label: "Concluído", tone: "success" },
  // usuários
  ativo: { label: "Ativo", tone: "success" },
  inativo: { label: "Inativo", tone: "neutral", icon: "minus" },
  // palcos
  // contatos do site
  "contato-novo": { label: "Novo", tone: "primary", icon: "envelope-simple" },
  "contato-respondido": { label: "Respondido", tone: "success" },
  "contato-arquivado": { label: "Arquivado", tone: "neutral" },
  "palco-ativo": { label: "Ativo", tone: "success" },
  "palco-inativo": { label: "Inativo", tone: "neutral", icon: "minus" },
};

export function StatusTag({ status, label }: { status: string; label?: string }) {
  const d = MAP[status] ?? { label: status, tone: "neutral" as Tone };
  return <Tag tone={d.tone} icon={d.icon}>{label ?? d.label}</Tag>;
}
export const statusLabel = (s: string) => MAP[s]?.label ?? s;

export function PublishedTag({ published }: { published: boolean }) {
  return published ? <Tag tone="primary" icon="globe">No site</Tag> : <Tag tone="neutral" icon="eye-slash">Oculto</Tag>;
}

const PRIO = { baixa: 1, media: 2, alta: 3, urgente: 4 } as const;
const PRIO_L = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" } as const;
export function Priority({ p }: { p: keyof typeof PRIO }) {
  return (
    <span className="prio ds-text-backoffice-body-sm" data-l={PRIO[p]}>
      <span className="prio__bars" aria-hidden><span /><span /><span /></span>
      {PRIO_L[p]}
    </span>
  );
}

/** Formato da palestra com cor própria (paleta categórica do DS). */
const FORMAT_COLOR: Record<string, string> = { Keynote: "01", Palestra: "03", Painel: "02", Entrevista: "05", Workshop: "06" };
export function FormatTag({ format }: { format: string }) {
  return <span className="otype otype--dot ds-text-backoffice-label-sm" style={{ ["--otype" as string]: `var(--color-dataviz-categorical-${FORMAT_COLOR[format] ?? ["04", "07", "08"][[...format].reduce((a, c) => a + c.charCodeAt(0), 0) % 3]})` }}>{format}</span>;
}
