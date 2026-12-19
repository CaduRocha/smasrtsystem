/**
 * Contrato de acesso a dados.
 *
 * As telas NUNCA importam os mocks direto: elas falam com um DataSource.
 * Hoje a implementação é `mockDataSource` (memória). Na fase funcional, basta criar
 * `supabaseDataSource` implementando a mesma interface (cada Repository vira um
 * select/insert/update/delete na tabela correspondente, com RLS por event_id) e
 * trocar a exportação em `src/lib/data/index.ts`. As interfaces não mudam.
 */
import type {
  AppUser, Booth, EventEdition, Contact, Lead, Notification, Role, Session, Speaker, Sponsor, SponsorCategory, Stage, Talk, Task, TicketCategory, TicketImport, TicketSale, Track, ID,
} from "./types";

export type Query<T> = Partial<Pick<T, Extract<keyof T, string>>>;

export interface Repository<T extends { id: ID }> {
  /** Lista com filtro de igualdade simples (ex.: { eventId, published: true }). */
  list(where?: Query<T>): Promise<T[]>;
  get(id: ID): Promise<T | undefined>;
  create(input: Omit<T, "id"> & { id?: ID }): Promise<T>;
  update(id: ID, patch: Partial<T>): Promise<T>;
  remove(id: ID): Promise<void>;
  /** Cria ou atualiza em lote, por uma chave natural (ex.: orderCode na importação Sympla). */
  upsertMany(rows: (Omit<T, "id"> & { id?: ID })[], key: keyof T): Promise<{ created: number; updated: number }>;
}

export interface DataSource {
  events: Repository<EventEdition>;
  speakers: Repository<Speaker>;
  tracks: Repository<Track>;
  talks: Repository<Talk>;
  stages: Repository<Stage>;
  sessions: Repository<Session>;
  sponsorCategories: Repository<SponsorCategory>;
  sponsors: Repository<Sponsor>;
  ticketCategories: Repository<TicketCategory>;
  ticketSales: Repository<TicketSale>;
  ticketImports: Repository<TicketImport>;
  booths: Repository<Booth>;
  tasks: Repository<Task>;
  notifications: Repository<Notification>;
  /** Mensagens do formulário de contato do site (só leitura e mudança de status). */
  contacts: Repository<Contact>;
  /** Interesses enviados pelo site (patrocínio e propostas de ingressos). Só leitura: a tabela não aceita edição. */
  leads: Repository<Lead>;
  roles: Repository<Role>;
  users: Repository<AppUser>;

  /** Formulário público "Seja palestrante": grava o pré-cadastro (sem dar leitura ao visitante). */
  submitSpeakerApplication(input: SpeakerApplication): Promise<{ protocol: string; dup: boolean }>;
  /**
   * Envia um arquivo e devolve a referência para guardar no registro.
   * Buckets públicos (fotos, artes, logos) devolvem a URL; "sponsor-files" (contratos etc.) é privado
   * e devolve uma referência que só abre com fileUrl (link temporário).
   */
  uploadFile(bucket: StorageBucket, file: File | Blob, folder: "applications" | "team"): Promise<string>;
  /** URL para abrir um arquivo guardado (link assinado de 1 h para arquivos privados). */
  fileUrl(ref: string): Promise<string>;
  /** Formulário "Seja patrocinador" do site: registra o pedido e avisa a equipe (notificação). */
  submitLead(input: LeadRequest): Promise<void>;
}

export type StorageBucket = "speaker-photos" | "speaker-art" | "sponsor-logos" | "sponsor-files";
export interface LeadRequest {
  eventId: ID;
  kind: "patrocinio" | "ingressos";
  name: string;
  company: string;
  email: string;
  phone: string;
  interest: string; // cota ou oferta de interesse
  message: string;
}
export interface SpeakerApplication {
  eventId: ID;
  fullName: string;
  name: string;
  role: string;
  company: string;
  bio: string;
  cpf: string;
  email: string;
  whatsapp: string;
  photoUrl?: string;
}
