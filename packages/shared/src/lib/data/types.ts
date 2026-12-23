/**
 * Modelo de domínio do SmartSummit.
 * Espelha o modelo de dados do PRD (seção 20). Os nomes em inglês batem com as
 * tabelas planejadas no Supabase (events, speakers, talks, sessions…), para que a
 * troca do mock pelo banco seja só uma troca de implementação do DataSource.
 */

export type ID = string;
export type ISODate = string; // "2027-03-04"
export type HHMM = string; // "09:30"

// ---------- Edições ----------
export type EventStatus = "planejamento" | "vendas-abertas" | "realizado" | "arquivado";
export interface EventEdition {
  id: ID;
  name: string;
  year: number;
  slug: string;
  description: string;
  startDate: ISODate;
  endDate: ISODate;
  venue: string;
  address: string;
  city: string;
  state: string;
  status: EventStatus;
  siteUrl: string;
  symplaUrl: string;
  notes?: string;
  ticketGoal: number;
  revenueGoal: number;
  /** Festa de 10 anos: link ou número do outro evento na Sympla, e a meta de receita dela. */
  partySymplaUrl?: string;
  partyRevenueGoal?: number;
  /** Metas de receita por fase da venda do evento (somam, idealmente, a meta de receita). */
  presaleRevenueGoal?: number; // pré-venda interna e externa
  warmupRevenueGoal?: number; // aquecimento
  finalRevenueGoal?: number; // reta final
}

// ---------- Conteúdo ----------
/** Funil de curadoria: pré-cadastro (site) → análise → convite → negociação → confirmado / recusado. */
export type SpeakerStatus = "pre-cadastro" | "em-analise" | "convidado" | "em-negociacao" | "confirmado" | "recusou";
export type SpeakerCategory = "Top Speaker" | "Palestrante" | "Mediador";
export type SpeakerSource = "site" | "manual" | "importacao";
export type AssetKind = "site" | "feed" | "stories";
/** Arte de divulgação: gerada automaticamente a partir da foto (PRD 7.4) ou substituída por arquivo. */
export type AssetStatus = "pendente" | "gerada" | "aprovada";
export interface SpeakerAsset {
  kind: AssetKind;
  status: AssetStatus; // pendente = sem foto/ainda não gerada · gerada = aguardando revisão · aprovada = vai para o link público
  mode: "auto" | "upload"; // auto = gerada pelo sistema · upload = arquivo enviado pelo marketing
  fileName?: string;
  url?: string; // só no modo upload (object URL no protótipo; Supabase Storage na fase funcional)
  by?: string;
  at?: string;
}
/** Cupom da Sympla. O sistema gera o código e as regras; o cadastro do cupom é feito no painel da Sympla. */
export interface Coupon {
  code: string;
  discount: number; // % de desconto (100 = cortesia)
  maxUses: number; // 0 = sem limite
  status: "gerado" | "ativo"; // ativo = já criado na Sympla
  at?: string;
}
export interface SentEmail {
  at: string; // ISO
  by: string;
  to: string;
  codes?: string[]; // cupons incluídos
}

export interface Speaker {
  id: ID;
  eventId: ID;
  fullName: string;
  name: string; // nome para exibição no site
  role: string;
  company: string;
  bio: string; // mini bio
  photoSeed: number; // retrato ilustrativo gerado (mock)
  photoUrl?: string; // foto enviada (object URL no protótipo; Supabase Storage na fase funcional)
  email: string;
  cpf: string;
  whatsapp: string; // telefone para contato
  category: SpeakerCategory;
  source: SpeakerSource;
  submittedAt?: string; // data/hora do envio pelo site
  internalNotes: string;
  status: SpeakerStatus;
  published: boolean;
  featured: boolean;
  assets: SpeakerAsset[];
  /** Cupons Sympla: cortesia (entrada gratuita do palestrante) e divulgação (desconto para os amigos). */
  coupons: { free?: Coupon; friends?: Coupon };
  /** E-mails já enviados ao palestrante. Quem grava é o servidor (/api/speakers/[id]/email). */
  emails?: { kit?: SentEmail; cupons?: SentEmail };
}

export interface Track {
  id: ID;
  eventId: ID;
  name: string;
  description: string;
  color: number; // índice 1..8 da paleta dataviz / identidade
}

export type TalkStatus = "rascunho" | "confirmada" | "cancelada";
/** Formatos iniciais; novos formatos podem ser cadastrados (ver lib/formats.ts). */
export type TalkFormat = "Palestra" | "Painel" | "Entrevista" | "Keynote" | "Workshop" | (string & {});
export type TalkSpeakerRole = "principal" | "palestrante" | "moderador";
export interface Talk {
  id: ID;
  eventId: ID;
  title: string;
  description: string;
  theme: string;
  trackId: ID;
  format: TalkFormat;
  status: TalkStatus;
  published: boolean;
  stageId?: ID; // palco previsto (a programação confirma)
  sponsorId?: ID; // palestra patrocinada
  tags?: string[]; // tags livres, criadas no próprio cadastro
  speakers: { speakerId: ID; role: TalkSpeakerRole }[];
}

export interface Stage {
  id: ID;
  eventId: ID;
  name: string;
  description: string;
  location: string;
  capacity: number;
  status: "ativo" | "inativo";
}

export type SessionStatus = "confirmada" | "a-confirmar" | "cancelada";
export interface Session {
  id: ID;
  eventId: ID;
  talkId: ID;
  stageId: ID;
  date: ISODate;
  start: HHMM;
  end: HHMM;
  status: SessionStatus;
  notes: string;
}

// ---------- Patrocínio ----------
export interface SponsorCategory {
  id: ID;
  eventId: ID;
  name: string;
  order: number;
  price: number;
  slots: number;
  benefits: string[];
}
export type SponsorStatus = "prospeccao" | "negociacao" | "contrato-assinado" | "pago";
export interface SponsorFile {
  id: ID;
  kind: "Logo" | "Backdrop" | "Manual da marca" | "Contrato" | "Outros";
  name: string;
  size: string;
  uploadedAt: ISODate;
  /** Referência do arquivo no Storage (abrir com db.fileUrl). */
  url?: string;
}
export interface SponsorHistory {
  at: string; // "12/11/2026 14:32"
  user: string;
  action: string;
}
export interface Sponsor {
  id: ID;
  eventId: ID;
  company: string;
  cnpj: string;
  contactName: string;
  email: string;
  whatsapp: string;
  salesRep: string;
  description: string;
  notes: string;
  categoryId: ID;
  website: string;
  value: number;
  status: SponsorStatus;
  published: boolean;
  logoStyle: number; // estilo do logotipo ilustrativo (enquanto o logo não é enviado)
  logoUrl?: string; // logo enviado (Storage público)
  files: SponsorFile[];
  history: SponsorHistory[];
}

// ---------- Vendas ----------
export interface TicketCategory {
  id: ID;
  eventId: ID;
  name: string;
  kind: "Feira" | "VIP";
  days: 1 | 2;
  price: number;
  capacity: number;
  perks: string[];
}
export type TicketSaleStatus = "aprovado" | "pendente" | "cancelado";
export interface TicketItem {
  name: string; // produto vendido, como está na Sympla
  price: number; // por ingresso
  quantity: number;
}
export interface TicketSale {
  id: ID;
  eventId: ID;
  orderCode: string;
  buyerName: string;
  email: string;
  /** null: tipo de ingresso da Sympla sem categoria com o mesmo nome no sistema */
  categoryId: ID | null;
  quantity: number;
  amount: number;
  date: ISODate;
  status: TicketSaleStatus;
  coupon?: string;
  /** Só nos pedidos sincronizados pela API da Sympla. */
  items?: TicketItem[];
  /** De qual evento da Sympla veio. Sem valor = evento principal. */
  source?: "evento" | "festa";
  importId: ID;
}
export interface TicketImport {
  id: ID;
  eventId: ID;
  fileName: string;
  importedAt: string;
  user: string;
  rows: number;
  created: number;
  updated: number;
  duplicates: number;
  errors: number;
}

export type BoothStatus = "disponivel" | "reservado" | "vendido";
export interface Booth {
  id: ID;
  eventId: ID;
  code: string;
  sector: "Mezanino A" | "Mezanino B";
  capacity: number;
  price: number;
  status: BoothStatus;
  buyer?: string;
  company?: string;
  contact?: string;
  saleDate?: ISODate;
  payment?: "Pix" | "Boleto" | "Cartão" | "Transferência";
  notes?: string;
}

// ---------- Operação ----------
export type TaskStatus = "a-fazer" | "em-andamento" | "em-revisao" | "concluido" | "cancelado";
export type TaskPriority = "baixa" | "media" | "alta" | "urgente";
export interface TaskComment {
  id: ID;
  at: string;
  user: string;
  text: string;
}
export interface Task {
  id: ID;
  eventId: ID;
  title: string;
  description: string;
  owner: string;
  participants: string[];
  category: string;
  priority: TaskPriority;
  start: ISODate;
  due: ISODate;
  status: TaskStatus;
  module: string;
  attachments: number;
  comments: TaskComment[];
}

export interface Notification {
  id: ID;
  eventId: ID;
  at: string;
  kind: "tarefa" | "prazo" | "agenda" | "vendas" | "sistema";
  title: string;
  text: string;
  read: boolean;
  href?: string;
}

/** Mensagem do formulário "Fale com a gente" do site (tabela contacts, função submit_contact). */
export type ContactStatus = "novo" | "respondido" | "arquivado";
export interface Contact {
  id: ID;
  eventId: ID;
  name: string;
  email: string;
  company: string;
  message: string;
  /** Origem da visita (utm_*, fbclid, gclid, página). */
  tracking: Record<string, string>;
  status: ContactStatus;
  /** "dd/mm/aaaa hh:mm" (horário de Brasília). */
  createdAt: string;
}

/** Interesse enviado pelo site ("Seja patrocinador" / proposta de ingressos), tabela leads (função submit_lead). Só leitura no admin. */
export interface Lead {
  id: ID;
  eventId: ID;
  kind: "patrocinio" | "ingressos";
  name: string;
  company: string;
  email: string;
  phone: string;
  /** Cota (ou oferta) escolhida no formulário; vazio = "Ainda não sei". */
  interest: string;
  message: string;
  /** "dd/mm/aaaa hh:mm" (horário de Brasília). */
  createdAt: string;
}

// ---------- Acesso ----------
export const MODULES = [
  "dashboard",
  "eventos",
  "site",
  "palestrantes",
  "palestras",
  "patrocinadores",
  "palcos",
  "programacao",
  "ingressos",
  "camarotes",
  "tarefas",
  "usuarios",
] as const;
export type ModuleKey = (typeof MODULES)[number];
export const ACTIONS = ["ver", "criar", "editar", "excluir", "importar", "exportar", "publicar"] as const;
export type Action = (typeof ACTIONS)[number];

export interface Role {
  id: ID;
  name: string;
  description: string;
  system: boolean;
  permissions: Partial<Record<ModuleKey, Action[]>>;
}
export interface AppUser {
  id: ID;
  name: string;
  email: string;
  status: "ativo" | "convidado" | "inativo";
  roleId: ID;
  eventId: ID; // edição vinculada (regra do PRD: um usuário, uma edição)
  lastAccess: string;
}
