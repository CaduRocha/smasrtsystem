import type { Metadata } from "next";
import { getSiteData } from "@/lib/site-data";
import { PageHead, CtaBand } from "@/components/site/ui";
import { SpeakersExplorer } from "@/components/site/interactive";

export const metadata: Metadata = { title: "Palestrantes", description: "Conheça os palestrantes confirmados do SmartSummit 2027." };

export default async function SpeakersPage() {
  const d = await getSiteData();
  return (
    <>
      <PageHead crumb="Palestrantes" title="Quem sobe ao palco em 2027" lead={`${d.speakers.length} palestrantes confirmados até agora. Novos nomes entram toda semana.`} />
      <section className="band">
        <div className="wrap">
          <SpeakersExplorer speakers={d.speakers} talks={d.talks} sessions={d.sessions} stages={d.stages} tracks={d.tracks} />
        </div>
      </section>
      <CtaBand url={d.event.symplaUrl} />
    </>
  );
}
