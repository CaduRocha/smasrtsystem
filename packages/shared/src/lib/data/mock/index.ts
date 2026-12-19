import type { DataSource } from "../source";
import type { Speaker } from "../types";
import { memoryRepo } from "./memory-repo";
import * as seed from "./seed";

const onlyDigits = (s: string) => s.replace(/\D/g, "");
const speakers = memoryRepo(seed.speakers, "sp");
const notifications = memoryRepo(seed.notifications, "nt");

/** Implementação MOCK do DataSource (memória do navegador/servidor). */
export const mockDataSource: DataSource = {
  events: memoryRepo(seed.events, "ev"),
  speakers,
  tracks: memoryRepo(seed.tracks, "tr"),
  talks: memoryRepo(seed.talks, "tk"),
  stages: memoryRepo(seed.stages, "st"),
  sessions: memoryRepo(seed.sessions, "ss"),
  sponsorCategories: memoryRepo(seed.sponsorCategories, "sc"),
  sponsors: memoryRepo(seed.sponsors, "so"),
  ticketCategories: memoryRepo(seed.ticketCategories, "tc"),
  ticketSales: memoryRepo(seed.ticketSales, "ts"),
  ticketImports: memoryRepo(seed.ticketImports, "ti"),
  booths: memoryRepo(seed.booths, "bo"),
  tasks: memoryRepo(seed.tasks, "ta"),
  notifications,
  contacts: memoryRepo(seed.contacts, "ct"),
  leads: memoryRepo(seed.leads, "ld"),
  roles: memoryRepo(seed.roles, "rl"),
  users: memoryRepo(seed.users, "us"),

  // Mesma regra da função submit_speaker_application do banco.
  async submitSpeakerApplication(p) {
    const all = await speakers.list({ eventId: p.eventId });
    const at = new Date();
    const stamp = `${at.toISOString().slice(0, 10)} ${at.toTimeString().slice(0, 5)}`;
    const protocol = `SS27-${at.getTime().toString(36).toUpperCase().slice(-6)}`;
    const dup = all.find((s) => s.email.toLowerCase() === p.email.trim().toLowerCase());
    if (dup) {
      await speakers.update(dup.id, { internalNotes: `${dup.internalNotes ? dup.internalNotes + "\n" : ""}Novo envio pelo formulário público em ${stamp} (protocolo ${protocol}). Conferir dados.` });
      return { protocol, dup: true };
    }
    // CPF repetido com outro e-mail: cadastra e sinaliza (o admin marca como "CPF duplicado")
    const sameCpf = all.filter((s) => onlyDigits(s.cpf) === onlyDigits(p.cpf)).map((s) => `${s.name} (${s.email})`).join(", ");
    const sp: Omit<Speaker, "id"> = {
      eventId: p.eventId, fullName: p.fullName.trim(), name: p.name.trim(), role: p.role.trim(), company: p.company.trim(), bio: p.bio.trim(),
      photoSeed: Math.floor(Math.random() * 30), photoUrl: p.photoUrl, email: p.email.trim(), cpf: p.cpf, whatsapp: p.whatsapp,
      category: "Palestrante", source: "site", submittedAt: stamp,
      internalNotes: `Protocolo ${protocol}. Consentimento LGPD registrado em ${stamp}.${sameCpf ? `\nAtenção: CPF já usado no cadastro de ${sameCpf}. Conferir duplicidade.` : ""}`, status: "pre-cadastro", published: false, featured: false,
      assets: (["feed", "stories", "site"] as const).map((kind) => ({ kind, status: "pendente", mode: "auto" })), coupons: {},
    };
    await speakers.create(sp);
    return { protocol, dup: false };
  },
  async uploadFile(_bucket, file) {
    return URL.createObjectURL(file);
  },
  async fileUrl(ref) {
    return ref;
  },
  async submitLead(p) {
    await mockDataSource.leads.create({ ...p, createdAt: new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }).slice(0, 17).replace(",", "") });
    await notifications.create({ eventId: p.eventId, at: "agora", kind: "sistema", title: p.kind === "patrocinio" ? "Novo interesse em patrocínio" : "Pedido de proposta de ingressos", text: `${p.name} (${p.company}) · ${p.interest || "sem cota definida"} · ${p.email}`, read: false, href: "/patrocinadores" });
  },
};

export { CURRENT_EVENT_ID, TEAM, ROLE_IDS } from "./seed";
export const DEMO_USER_ID = seed.users[0].id;
