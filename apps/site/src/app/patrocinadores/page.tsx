import type { Metadata } from "next";
import { getSiteData } from "@/lib/site-data";
import { PageHead, SIcon } from "@/components/site/ui";
import { SectionHead, SponsorWall } from "@/components/site/sections";
import { SponsorLeadForm } from "@/components/site/interactive";

export const metadata: Metadata = { title: "Patrocinadores", description: "Marcas que fazem o SmartSummit 2027 e como patrocinar o evento." };

export default async function SponsorsPage() {
  const d = await getSiteData();
  const main = d.cats.filter((c) => ["Master", "Prime", "Smart Pro", "Smart"].includes(c.name));
  return (
    <>
      <PageHead crumb="Patrocinadores" title="Marcas que fazem o SmartSummit" lead={`${d.sponsors.length} patrocinadores e parceiros já confirmados para a edição de 10 anos.`}>
        <div><a className="sbtn sbtn--teal" href="#seja">Quero patrocinar<SIcon name="arrow-down" /></a></div>
      </PageHead>
      <section className="band"><div className="wrap"><SponsorWall sponsors={d.sponsors} cats={d.cats} /></div></section>
      <section className="band band--night" id="seja" aria-labelledby="seja-h">
        <div className="wrap">
          <SectionHead eyebrow="Seja patrocinador" title={<span id="seja-h">Coloque sua marca na frente de 10 mil decisores</span>} lead="Cotas com estande, presença no palco, ingressos e ativações. O time comercial monta a proposta com você." />
          <div className="cotas">
            {main.map((c) => (
              <article className="cota" key={c.id}>
                <h3>{c.name}</h3>
                <p style={{ fontSize: 13, color: "rgba(255,255,255,.65)" }}>{c.slots === 1 ? "Cota única" : `${c.slots} cotas`}</p>
                <ul>{c.benefits.map((b) => <li key={b}><SIcon name="check" />{b}</li>)}</ul>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="band band--mist" aria-labelledby="form-h">
        <div className="wrap split">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="eyebrow">Fale com o comercial</span>
            <h2 className="h-lg" id="form-h">Vamos montar a sua presença no evento</h2>
            <p className="lead">Conte um pouco sobre a sua marca. Respondemos em até 2 dias úteis com o media kit e a planta da feira.</p>
          </div>
          <SponsorLeadForm cotas={d.cats.map((c) => c.name)} />
        </div>
      </section>
    </>
  );
}
