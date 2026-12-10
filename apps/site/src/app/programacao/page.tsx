import type { Metadata } from "next";
import { getSiteData } from "@/lib/site-data";
import { PageHead, SIcon, CtaBand } from "@/components/site/ui";
import { ScheduleExplorer } from "@/components/site/interactive";

export const metadata: Metadata = { title: "Programação", description: "Programação completa do SmartSummit 2027, por dia, palco e trilha." };

export default async function SchedulePage() {
  const d = await getSiteData();
  return (
    <>
      <PageHead crumb="Programação" title="Programação" lead={`${d.sessions.length} sessões em ${d.stages.length} palcos, nos dias 4 e 5 de março. Filtre por palco ou trilha para montar a sua agenda.`}>
        <p style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, color: "rgba(255,255,255,.75)" }}><SIcon name="info" />A programação pode mudar. Esta página sempre mostra a versão mais recente.</p>
      </PageHead>
      <section className="band">
        <div className="wrap">
          <ScheduleExplorer days={[d.event.startDate, d.event.endDate]} speakers={d.speakers} talks={d.talks} sessions={d.sessions} stages={d.stages} tracks={d.tracks} />
        </div>
      </section>
      <CtaBand url={d.event.symplaUrl} />
    </>
  );
}
