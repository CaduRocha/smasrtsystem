/**
 * DADOS DE EXEMPLO · 1 amostra por funcionalidade (pronto para subir).
 *
 * - Dados de exemplo: 1 registro de cada (palestrante confirmado, pré-cadastro do formulário público,
 *   palestra, sessão, patrocinador, venda, importação, tarefa, notificação, usuário…).
 * - Configuração inicial do PRD (não é amostra): perfis de acesso (5), categorias de cota (8),
 *   categorias de ingresso (4) e os 8 camarotes da edição 2027.
 * - IDs são UUIDs fixos: o mesmo conjunto vira `supabase/seed.sql` (npm run db:seed-sql), então o
 *   protótipo em memória e o banco começam iguais.
 * Nomes, CPF, CNPJ e contatos são fictícios.
 */
import { freeCoupon, friendsCoupon } from "../../coupons";
import type {
  AppUser, Booth, Contact, EventEdition, Lead, Notification, Role, Session, Speaker, Sponsor, SponsorCategory, Stage, Talk, Task, TicketCategory, TicketImport, TicketSale, Track, Action, ModuleKey,
} from "../types";
import { MODULES, ACTIONS } from "../types";

/** UUID fixo e legível: 00000000-0000-4000-8<tipo>-<n>. */
const uid = (kind: number, n: number) => `00000000-0000-4000-8${kind.toString(16).padStart(3, "0")}-${n.toString(16).padStart(12, "0")}`;

// ---------- Edição ----------
export const CURRENT_EVENT_ID = uid(1, 2027);
const E = CURRENT_EVENT_ID;
export const events: EventEdition[] = [{
  id: E, name: "SmartSummit 2027", year: 2027, slug: "smartsummit-2027",
  description: "A 10ª edição do evento que conecta o Rio ao futuro dos negócios: dois dias de conteúdo sobre investimentos, inovação e empreendedorismo, feira de negócios e relacionamento.",
  startDate: "2027-03-04", endDate: "2027-03-05", venue: "ExpoRio Cidade Nova",
  address: "R. Beatriz Larragoiti Lucas, s/n · Cidade Nova", city: "Rio de Janeiro", state: "RJ",
  status: "vendas-abertas", siteUrl: "https://smartsummit.com.br",
  symplaUrl: "https://www.sympla.com.br/evento/smart-summit-2027/3645571",
  partySymplaUrl: "3687656", partyRevenueGoal: 407000, presaleRevenueGoal: 247000,
  notes: "Edição comemorativa de 10 anos.", ticketGoal: 10000, revenueGoal: 6500000,
}];

// ---------- Perfis de acesso (configuração do PRD, seção 4) ----------
const all = (): Action[] => [...ACTIONS];
const view = (): Action[] => ["ver"];
const contentMods: ModuleKey[] = ["site", "palestrantes", "palestras", "patrocinadores", "palcos", "programacao"];
/** IDs fixos dos perfis do sistema (usados nas telas de usuários). */
export const ROLE_IDS = { admin: uid(2, 1), marketing: uid(2, 2), comercial: uid(2, 3), producao: uid(2, 4), operacional: uid(2, 5) } as const;
export const roles: Role[] = [
  { id: ROLE_IDS.admin, name: "Administrador da edição", description: "Acesso total à edição, inclusive usuários e perfis.", system: true, permissions: Object.fromEntries(MODULES.map((m) => [m, all()])) },
  { id: ROLE_IDS.marketing, name: "Marketing", description: "Conteúdo do site, palestrantes, palestras e programação.", system: true, permissions: { dashboard: view(), ...Object.fromEntries(contentMods.map((m) => [m, ["ver", "criar", "editar", "importar", "exportar", "publicar"] as Action[]])), tarefas: ["ver", "criar", "editar"] } },
  { id: ROLE_IDS.comercial, name: "Comercial", description: "Patrocinadores, ingressos e camarotes.", system: true, permissions: { dashboard: view(), patrocinadores: ["ver", "criar", "editar", "importar", "exportar"], ingressos: ["ver", "importar", "exportar"], camarotes: ["ver", "criar", "editar", "exportar"], tarefas: ["ver", "criar", "editar"] } },
  { id: ROLE_IDS.producao, name: "Produção", description: "Palcos, programação e tarefas de produção.", system: true, permissions: { dashboard: view(), palcos: ["ver", "criar", "editar"], programacao: ["ver", "editar"], palestrantes: view(), tarefas: ["ver", "criar", "editar", "excluir"] } },
  { id: ROLE_IDS.operacional, name: "Operacional", description: "Tarefas e consulta de programação e camarotes.", system: true, permissions: { dashboard: view(), programacao: view(), camarotes: view(), tarefas: ["ver", "criar", "editar"] } },
];

// ---------- Usuário (amostra) ----------
export const users: AppUser[] = [
  { id: uid(3, 1), name: "Ana Ribeiro", email: "ana.ribeiro@exemplo.com", status: "ativo", roleId: ROLE_IDS.admin, eventId: E, lastAccess: "Hoje, 09:12" },
];
/** Nomes da equipe (responsáveis de tarefas, comercial). Na fase funcional vem da lista de usuários (useTeam). */
export const TEAM = users.map((u) => u.name);

// ---------- Território/Trilha, palco ----------
export const tracks: Track[] = [{ id: uid(4, 1), eventId: E, name: "Investimentos", description: "Renda fixa, renda variável, fundos e alocação.", color: 1 }];
export const stages: Stage[] = [{ id: uid(5, 1), eventId: E, name: "Palco Principal", description: "Keynotes e painéis de abertura.", location: "Pavilhão 1", capacity: 3000, status: "ativo" }];

// ---------- Patrocínio: categorias de cota (configuração do PRD) + 1 patrocinador ----------
const catDefs: [string, number, number, string[]][] = [
  ["Master", 600000, 1, ["Naming do palco principal", "Estande de 120 m²", "40 ingressos VIP", "Fala na abertura"]],
  ["Prime", 300000, 6, ["Estande de 60 m²", "20 ingressos VIP", "Painel patrocinado"]],
  ["Smart Pro", 150000, 8, ["Estande de 36 m²", "10 ingressos VIP", "Logo no backdrop"]],
  ["Smart", 80000, 20, ["Estande de 18 m²", "6 ingressos VIP", "Logo no site"]],
  ["Basic Pro", 40000, 8, ["Estande de 9 m²", "4 ingressos feira", "Logo no site"]],
  ["Parceiro Estratégico", 15000, 20, ["Logo no site", "2 ingressos VIP"]],
  ["Media Partner", 0, 6, ["Permuta de mídia", "Credencial de imprensa"]],
  ["App Oficial", 0, 1, ["Permuta de tecnologia", "Logo na sinalização"]],
];
export const sponsorCategories: SponsorCategory[] = catDefs.map(([name, price, slots, benefits], i) => ({
  id: uid(6, i + 1), eventId: E, name, order: i + 1, price, slots, benefits,
}));
export const sponsors: Sponsor[] = [{
  id: uid(7, 1), eventId: E, company: "Vértice Capital", cnpj: "12.345.678/0001-90", contactName: "Luana Prado",
  email: "luana.prado@verticecapital.com.br", whatsapp: "(21) 98765-4321", salesRep: "Ana Ribeiro",
  description: "Vértice Capital é patrocinadora Prime do SmartSummit 2027.", notes: "",
  categoryId: sponsorCategories[1].id, website: "https://example.com/patrocinador/vertice-capital",
  value: 300000, status: "pago", published: true, logoStyle: 1,
  files: [{ id: uid(8, 1), kind: "Logo", name: "logo-vertice-capital.svg", size: "48 KB", uploadedAt: "2026-10-14" }],
  history: [{ at: "02/10/2026 09:05", user: "Ana Ribeiro", action: "Cadastrou o patrocinador" }],
}];

// ---------- Palestrantes: 1 confirmado (artes, cupons, link público) + 1 pré-cadastro do formulário público ----------
export const speakers: Speaker[] = [
  {
    id: uid(9, 1), eventId: E, fullName: "Rafael Moreira Lima", name: "Rafael Moreira", role: "CEO", company: "Vértice Capital",
    bio: "Fundou a Vértice Capital em 2012 e transformou a casa em uma das maiores redes de assessoria de investimentos do Rio de Janeiro.",
    photoSeed: 2, email: "rafael.moreira@exemplo.com", cpf: "123.456.789-09", whatsapp: "(21) 99876-5432",
    category: "Top Speaker", source: "manual", internalNotes: "Pediu camarim individual.", status: "confirmado", published: true, featured: true,
    assets: (["feed", "stories", "site"] as const).map((kind) => ({ kind, status: "aprovada" as const, mode: "auto" as const, by: "Sistema", at: "2026-11-20 10:00" })),
    coupons: { free: freeCoupon("Rafael Moreira", "ativo"), friends: friendsCoupon("Rafael Moreira", "ativo") },
  },
  {
    id: uid(9, 2), eventId: E, fullName: "Lívia Barreto Monteiro", name: "Lívia Barreto", role: "Head de Produto", company: "Bossa Bank",
    bio: "Lidera produtos digitais de investimento para o público jovem e já lançou três apps com mais de 1 milhão de usuários.",
    photoSeed: 26, email: "livia.barreto@exemplo.com", cpf: "987.654.321-00", whatsapp: "(21) 98811-2233",
    category: "Palestrante", source: "site", submittedAt: "2026-12-01 21:14", internalNotes: "Protocolo SS27-DEMO01. Consentimento LGPD registrado em 2026-12-01 21:14.",
    status: "pre-cadastro", published: false, featured: false,
    assets: (["feed", "stories", "site"] as const).map((kind) => ({ kind, status: "pendente" as const, mode: "auto" as const })), coupons: {},
  },
];

// ---------- Palestra + sessão na programação ----------
export const talks: Talk[] = [{
  id: uid(10, 1), eventId: E, title: "O futuro da assessoria de investimentos", description: "Como a assessoria muda com tecnologia, regulação e um investidor mais exigente.",
  theme: "Assessoria", trackId: tracks[0].id, format: "Keynote", status: "confirmada", published: true, tags: ["IA", "Regulação"],
  stageId: stages[0].id, sponsorId: sponsors[0].id, speakers: [{ speakerId: speakers[0].id, role: "principal" }],
}];
export const sessions: Session[] = [{
  id: uid(11, 1), eventId: E, talkId: talks[0].id, stageId: stages[0].id, date: "2027-03-04", start: "09:30", end: "10:20", status: "confirmada", notes: "",
}];

// ---------- Ingressos: categorias (configuração do PRD) + 1 importação + 1 venda ----------
export const ticketCategories: TicketCategory[] = [
  { id: uid(12, 1), eventId: E, name: "Feira Normal · 1 dia", kind: "Feira", days: 1, price: 290, capacity: 4500, perks: ["Acesso à feira de negócios", "Plenária e palcos abertos", "Certificado digital"] },
  { id: uid(12, 2), eventId: E, name: "Feira Normal · 2 dias", kind: "Feira", days: 2, price: 490, capacity: 4000, perks: ["Acesso à feira de negócios", "Plenária e palcos abertos", "Certificado digital"] },
  { id: uid(12, 3), eventId: E, name: "VIP · 1 dia", kind: "VIP", days: 1, price: 990, capacity: 700, perks: ["Tudo do ingresso Feira", "Lounge VIP com open food", "Lugar reservado na Plenária", "Networking com palestrantes"] },
  { id: uid(12, 4), eventId: E, name: "VIP · 2 dias", kind: "VIP", days: 2, price: 1690, capacity: 600, perks: ["Tudo do ingresso Feira", "Lounge VIP com open food", "Lugar reservado na Plenária", "Networking com palestrantes", "Kit exclusivo"] },
];
export const ticketImports: TicketImport[] = [
  { id: uid(13, 1), eventId: E, fileName: "sympla-pedidos-2026-12-01.csv", importedAt: "01/12/2026 17:15", user: "Ana Ribeiro", rows: 1, created: 1, updated: 0, duplicates: 0, errors: 0 },
];
export const ticketSales: TicketSale[] = [
  { id: uid(14, 1), eventId: E, orderCode: "SYM-48210037", buyerName: "Gabriela Souza", email: "gabriela.souza@exemplo.com", categoryId: ticketCategories[1].id, quantity: 2, amount: 980, date: "2026-11-28", status: "aprovado", importId: ticketImports[0].id },
];

// ---------- Camarotes: os 8 da edição 2027 (configuração do PRD), 1 vendido como amostra ----------
const boothDefs: [string, Booth["sector"], number, number][] = [
  ["A1", "Mezanino A", 12, 36000], ["A2", "Mezanino A", 12, 36000], ["A3", "Mezanino A", 12, 36000], ["A4", "Mezanino A", 16, 44000],
  ["B1", "Mezanino B", 10, 28000], ["B2", "Mezanino B", 10, 28000], ["B3", "Mezanino B", 10, 28000], ["B4", "Mezanino B", 10, 28000],
];
export const booths: Booth[] = boothDefs.map(([code, sector, capacity, price], i) => (i === 0
  ? { id: uid(15, i + 1), eventId: E, code, sector, capacity, price, status: "vendido", buyer: "Vértice Capital", company: "Vértice Capital", contact: "Luana Prado", saleDate: "2026-11-10", payment: "Pix", notes: "" }
  : { id: uid(15, i + 1), eventId: E, code, sector, capacity, price, status: "disponivel", notes: "" }));

// ---------- Operação ----------
export const tasks: Task[] = [{
  id: uid(16, 1), eventId: E, title: "Enviar briefing aos palestrantes confirmados", description: "Formato, horário, palco e orientações de chegada.",
  owner: "Ana Ribeiro", participants: [], category: "Conteúdo", priority: "media", start: "2026-12-01", due: "2026-12-15", status: "a-fazer", module: "Palestrantes",
  attachments: 0, comments: [],
}];
export const notifications: Notification[] = [
  { id: uid(17, 1), eventId: E, at: "há 1 h", kind: "prazo", title: "Prazo próximo", text: "Enviar briefing aos palestrantes confirmados até 15/12.", read: false, href: "/tarefas" },
];

// ---------- Contatos do site (formulário "Fale com a gente") ----------
export const contacts: Contact[] = [
  { id: uid(18, 1), eventId: E, name: "Marina Costa", email: "marina.costa@exemplo.com", company: "Empresa Exemplo", message: "Gostaria de saber se haverá meia-entrada para estudantes.", tracking: { utm_source: "instagram", utm_campaign: "lancamento" }, status: "novo", createdAt: "10/12/2026 14:32" },
];

// ---------- Interesse em patrocínio (formulário "Seja patrocinador" do site) ----------
export const leads: Lead[] = [
  { id: uid(19, 1), eventId: E, kind: "patrocinio", name: "Rodrigo Alves", company: "Atlântica Investimentos", email: "rodrigo.alves@exemplo.com", phone: "(21) 99876-5432", interest: "Smart Pro", message: "Queremos entender as contrapartidas da cota e se há espaço para estande.", createdAt: "12/12/2026 10:05" },
  { id: uid(19, 2), eventId: E, kind: "patrocinio", name: "Fernanda Luz", company: "Luz Seguros", email: "fernanda@exemplo.com", phone: "", interest: "", message: "", createdAt: "15/12/2026 18:40" },
];
