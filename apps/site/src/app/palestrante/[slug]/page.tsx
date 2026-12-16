import type { Metadata } from "next";
import { CURRENT_EVENT_ID, db } from "@/lib/data";
import { speakerSlug } from "@/lib/coupons";
import { SpeakerKit } from "@/components/site/SpeakerKit";
import { PageHead } from "@/components/site/ui";

/** Link público do palestrante (PRD 7.5): artes aprovadas, compartilhar e cupom para os amigos. Fora do menu e sem indexação. */
async function load(slug: string) {
  const where = { eventId: CURRENT_EVENT_ID };
  const [event, speakers, talks, sessions, stages] = await Promise.all([
    db.events.get(CURRENT_EVENT_ID), db.speakers.list({ ...where, status: "confirmado" }), db.talks.list(where), db.sessions.list(where), db.stages.list(where),
  ]);
  const speaker = speakers.find((s) => speakerSlug(s.name) === slug);
  if (!speaker) return { event: event!, speaker: null, agenda: [] };
  const mine = talks.filter((t) => t.status !== "cancelada" && t.speakers.some((x) => x.speakerId === speaker.id));
  const agenda = mine.map((t) => {
    const s = sessions.find((x) => x.talkId === t.id && x.status !== "cancelada");
    return { title: t.title, format: t.format, date: s?.date, start: s?.start, stage: stages.find((st) => st.id === (s?.stageId ?? t.stageId))?.name };
  });
  return { event: event!, speaker, agenda };
}

// Sempre lê o banco na hora: artes e cupons aprovados no admin aparecem no próximo acesso, sem cache.
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { speaker } = await load((await params).slug);
  if (!speaker) return { title: "Palestrante", robots: { index: false, follow: false } };
  // Prévia do link (WhatsApp, LinkedIn, Facebook): arte do feed enviada pelo marketing ou a foto do palestrante
  const feed = speaker.assets.find((a) => a.kind === "feed" && a.status === "aprovada" && a.mode === "upload" && a.url);
  const image = feed?.url ?? speaker.photoUrl;
  const title = `${speaker.name} no SmartSummit 2027`;
  const description = `${speaker.name} (${speaker.role} · ${speaker.company}) vai palestrar no SmartSummit 2027, dias 4 e 5 de março no ExpoRio, Rio de Janeiro.`;
  return {
    title, description, robots: { index: false, follow: false },
    openGraph: { title, description, type: "profile", locale: "pt_BR", siteName: "SmartSummit 2027", ...(image ? { images: [{ url: image, alt: title }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function SpeakerPublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const d = await load((await params).slug);
  if (!d.speaker) return <PageHead crumb="Palestrante" title="Link não encontrado" lead="Confira o endereço que você recebeu da equipe do SmartSummit ou fale com a gente." />;
  return <SpeakerKit speaker={d.speaker} agenda={d.agenda} symplaUrl={d.event.symplaUrl} />;
}
