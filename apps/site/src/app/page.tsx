import Link from "next/link";
import { getSiteData } from "@/lib/site-data";
import { HeroStage, VenueArt, Cubes } from "@/components/site/art";
import { SIcon, SiteLogo, SymplaButton } from "@/components/site/ui";
import { Countdown, ScheduleExplorer, SpeakerRail, TicketOffers } from "@/components/site/interactive";
import { trackColor } from "@/components/site/colors";
import { Faq, FAQ, SectionHead, SponsorWall } from "@/components/site/sections";

export default async function HomePage() {
  const d = await getSiteData();
  const featured = [...d.speakers.filter((s) => s.featured), ...d.speakers.filter((s) => !s.featured)];
  return (
    <>
      <section className="hero">
        <div className="hero__art"><HeroStage /></div>
        <div className="wrap hero__in">
          <div className="hero__main">
            <SiteLogo xl href={null} />
            <div className="hero__date">
              <svg className="chev" viewBox="0 0 28 40" aria-hidden><path d="M0 0 L16 20 L0 40 L12 40 L28 20 L12 0Z" fill="#46e3cc" /></svg>
              <span>04 e 05 de março de 2027<small>EXPORIO CIDADE NOVA · RIO DE JANEIRO</small></span>
            </div>
            <p className="hero__tag">O evento que conecta o Rio ao futuro dos negócios. Dez anos de conteúdo, negócios e relacionamento.</p>
            <div className="hero__ctas">
              <SymplaButton url={d.event.symplaUrl} />
              <Link className="sbtn sbtn--ghost" href="/programacao">Ver programação</Link>
            </div>
          </div>
          <div className="hero__aside">
            <p>Faltam para a abertura</p>
            <Countdown target="2027-03-04T09:00:00-03:00" />
          </div>
        </div>
      </section>

      <section className="band band--night" aria-labelledby="numeros">
        <div className="wrap">
          <SectionHead center eyebrow="SmartSummit 2026 em números" title={<span id="numeros">Transforme suas <span className="hl">conquistas</span> com <span className="hl">experiências</span> ao vivo</span>} />
          <div className="stats">
            {[
              ["handshake", "+85", "parceiros"], ["users", "+10.000", "participantes"], ["microphone-stage", "+350", "palestrantes"], ["squares-four", "5.500 m²", "de estrutura"], ["books", "11", "áreas de conteúdo"],
            ].map(([ic, n, l]) => (
              <div className="stat" key={l}><span className="stat__ic"><SIcon name={ic as "users"} /></span><span className="stat__n">{n}</span><span className="stat__l">{l}</span></div>
            ))}
          </div>
        </div>
      </section>

      <section className="band band--deep" aria-labelledby="palestrantes-h">
        <div className="wrap">
          <SectionHead eyebrow="Line-up 2027" title={<span id="palestrantes-h">Palestrantes confirmados</span>} lead="Economistas, gestores, fundadores e nomes do entretenimento falam sobre o que vem por aí." link={{ href: "/palestrantes", label: `Ver todos os ${d.speakers.length}` }} />
          <SpeakerRail rows={3} speakers={featured} talks={d.talks} sessions={d.sessions} stages={d.stages} tracks={d.tracks} />
        </div>
      </section>

      <section className="band band--mist" aria-labelledby="areas-h">
        <div className="wrap">
          <SectionHead eyebrow="Conteúdo" title={<span id="areas-h">11 áreas de conteúdo em 4 palcos</span>} lead="Escolha a trilha que mais conversa com o seu momento e monte a sua agenda." />
          <div className="areas">
            {d.tracks.map((t) => (
              <div className="area" key={t.id}><span className="area__dot" style={{ background: trackColor(t) }} /><div><b>{t.name}</b><span>{t.description}</span></div></div>
            ))}
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="prog-h">
        <div className="wrap">
          <SectionHead eyebrow="Programação" title={<span id="prog-h">Os primeiros horários de cada dia</span>} link={{ href: "/programacao", label: "Programação completa" }} />
          <ScheduleExplorer days={[d.event.startDate, d.event.endDate]} limit={3} speakers={d.speakers} talks={d.talks} sessions={d.sessions} stages={d.stages} tracks={d.tracks} />
        </div>
      </section>

      <section className="band band--teal" id="local" aria-labelledby="local-h">
        <div className="wrap venue">
          <div className="venue__txt">
            <h2 className="h-lg" id="local-h">Conheça o local</h2>
            <p>O ExpoRio Cidade Nova, no centro do Rio de Janeiro, recebe o SmartSummit com mais de 5.000 m² de estrutura: Plenária, palcos paralelos, área de podcasts, feira de negócios com dezenas de expositores e praça de alimentação.</p>
            <p>Uma grande oportunidade de relacionamento com assessores de investimentos, clientes, prospects e profissionais da área.</p>
            <div className="facts">
              <div className="fact"><SIcon name="train" /><div><b>Metrô Cidade Nova</b><span>a poucos minutos a pé</span></div></div>
              <div className="fact"><SIcon name="car-profile" /><div><b>Estacionamento</b><span>no local, pago</span></div></div>
              <div className="fact"><SIcon name="wheelchair" /><div><b>Acessível</b><span>rampas, elevadores e Libras</span></div></div>
              <div className="fact"><SIcon name="bowl-food" /><div><b>Alimentação</b><span>praça com food trucks</span></div></div>
            </div>
            <div><Link className="sbtn sbtn--purple" href="/sobre#local">Como chegar<SIcon name="arrow-right" /></Link></div>
          </div>
          <div className="venue__art">
            <VenueArt />
            <div className="venue__tag"><b>ExpoRio Cidade Nova</b><span>Rio de Janeiro · RJ</span></div>
          </div>
        </div>
      </section>

      <section className="band" aria-labelledby="ing-h">
        <div className="wrap">
          <SectionHead center eyebrow="Ingressos" title={<span id="ing-h">Escolha como viver o SmartSummit</span>} lead="Venda oficial pela Sympla. Valores do lote atual." />
          <TicketOffers tickets={d.tickets} url={d.event.symplaUrl} />
          <p className="muted" style={{ textAlign: "center", marginTop: 20, fontSize: 14 }}>Comprando para a equipe? <Link className="slink" href="/inscricoes#grupos">Veja condições para grupos e camarotes</Link></p>
        </div>
      </section>

      <section className="band band--mist" aria-labelledby="pat-h">
        <div className="wrap">
          <SectionHead center title={<span id="pat-h">Patrocinadores e parceiros da edição 2027</span>} />
          <SponsorWall sponsors={d.sponsors} cats={d.cats} />
          <div style={{ display: "flex", justifyContent: "center", marginTop: 24 }}><Link className="sbtn sbtn--teal" href="/patrocinadores#seja">Quero ser um patrocinador</Link></div>
        </div>
      </section>

      <section className="band band--purple" aria-labelledby="faq-h" style={{ position: "relative", overflow: "hidden" }}>
        <Cubes className="phead__art" />
        <div className="wrap" style={{ position: "relative" }}>
          <SectionHead center title={<span id="faq-h">Perguntas frequentes</span>} lead="Tudo o que você precisa saber antes de ir." />
          <Faq items={FAQ.slice(0, 7)} />
        </div>
      </section>
    </>
  );
}
