import { CURRENT_EVENT_ID, db } from "./data";

/** Carrega o conteúdo PUBLICADO da edição atual para o site (só itens com published = true). */
export async function getSiteData() {
  const where = { eventId: CURRENT_EVENT_ID };
  const [event, speakers, talks, sessions, stages, tracks, sponsors, cats, tickets] = await Promise.all([
    db.events.get(CURRENT_EVENT_ID),
    db.speakers.list({ ...where, published: true }),
    db.talks.list({ ...where, published: true }),
    db.sessions.list(where),
    db.stages.list({ ...where, status: "ativo" }),
    db.tracks.list(where),
    db.sponsors.list({ ...where, published: true }),
    db.sponsorCategories.list(where),
    db.ticketCategories.list(where),
  ]);
  const talkIds = new Set(talks.map((t) => t.id));
  const stageIds = new Set(stages.map((s) => s.id));
  return {
    event: event!,
    speakers: speakers.sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    talks,
    sessions: sessions.filter((s) => talkIds.has(s.talkId) && stageIds.has(s.stageId) && s.status !== "cancelada").sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)),
    stages,
    tracks,
    sponsors,
    cats: cats.sort((a, b) => a.order - b.order),
    tickets,
  };
}
export type SiteData = Awaited<ReturnType<typeof getSiteData>>;
