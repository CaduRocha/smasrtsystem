import type { Metadata } from "next";
import { getSiteData } from "@/lib/site-data";
import { PageHead, SIcon, CtaBand } from "@/components/site/ui";
import { VenueArt } from "@/components/site/art";
import { SectionHead } from "@/components/site/sections";

export const metadata: Metadata = { title: "Sobre o evento", description: "Dez anos conectando o Rio ao futuro dos negócios. Conheça o SmartSummit, o local e como chegar." };

const HISTORY: [string, string][] = [
  ["2017", "1ª edição, para 600 assessores, num auditório no Centro."],
  ["2019", "Primeira feira de negócios com 20 expositores."],
  ["2021", "Edição híbrida, transmitida para todo o Brasil."],
  ["2023", "Mudança para o ExpoRio e segundo palco."],
  ["2025", "Mais de 10 mil participantes em dois dias."],
  ["2027", "10ª edição, com 4 palcos e 11 trilhas."],
];
const FEATURES: [string, string, string][] = [
  ["microphone-stage", "Quatro palcos", "Plenária com os grandes nomes e palcos paralelos de Inovação, Mercado e conteúdos aprofundados no Auditório."],
  ["storefront", "Feira de negócios", "Estandes de gestoras, bancos, fintechs e parceiros para conhecer produtos e fechar negócios."],
  ["handshake", "Networking", "Áreas de convivência, lounge VIP e encontros com palestrantes para ampliar a sua rede."],
  ["play-circle", "Arena de podcasts", "Gravações ao vivo dos podcasts parceiros, abertas ao público da feira."],
  ["certificate", "Certificado", "Certificado digital para quem fizer o check-in, válido para horas de atualização profissional."],
  ["bowl-food", "Praça de alimentação", "Food trucks e cafés espalhados pelo pavilhão, com opções vegetarianas."],
];

export default async function AboutPage() {
  const d = await getSiteData();
  return (
    <>
      <PageHead crumb="Sobre o evento" title="Dez anos conectando o Rio ao futuro dos negócios" lead="O SmartSummit nasceu para aproximar assessores, investidores e empreendedores. Em 2027, a 10ª edição ocupa o ExpoRio Cidade Nova com dois dias de conteúdo, feira e relacionamento." />
      <section className="band band--deep" aria-labelledby="hist">
        <div className="wrap">
          <SectionHead eyebrow="Nossa história" title={<span id="hist">De um auditório a um pavilhão inteiro</span>} />
          <div className="timeline-h">{HISTORY.map(([y, t]) => <div className="tl-i" key={y}><b>{y}</b><span>{t}</span></div>)}</div>
        </div>
      </section>
      <section className="band band--mist" aria-labelledby="enc">
        <div className="wrap">
          <SectionHead eyebrow="O que você encontra" title={<span id="enc">Dois dias para aprender, fazer negócios e se conectar</span>} />
          <div className="features">{FEATURES.map(([ic, t, p]) => <article className="feat" key={t}><span className="feat__ic"><SIcon name={ic as "users"} className="ic--lg" /></span><h3>{t}</h3><p>{p}</p></article>)}</div>
        </div>
      </section>
      <section className="band" id="local" aria-labelledby="loc">
        <div className="wrap split">
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <span className="eyebrow">Local</span>
            <h2 className="h-lg" id="loc">{d.event.venue}</h2>
            <p className="lead">{d.event.address} · {d.event.city} ({d.event.state})</p>
            <div className="venue__art" style={{ aspectRatio: "16 / 10" }}><VenueArt /></div>
            <p className="muted" style={{ fontSize: 13 }}>Ilustração. A foto oficial do pavilhão entra na versão final.</p>
          </div>
          <div className="howto">
            <h3 className="h-md" style={{ marginBottom: 12 }}>Como chegar</h3>
            {[
              ["train", "Metrô", "Estação Cidade Nova, a poucos minutos a pé da entrada principal."],
              ["bus", "Ônibus", "Linhas que passam pela Av. Presidente Vargas e pela Cidade Nova."],
              ["car-profile", "Carro e aplicativo", "Estacionamento pago no local e ponto de embarque na portaria."],
              ["wheelchair", "Acessibilidade", "Rampas, elevadores, banheiros adaptados, lugares reservados e Libras na Plenária."],
              ["clock", "Horários", "Credenciamento a partir das 08:00. Palcos das 09:00 às 18:00, feira até 19:00."],
            ].map(([ic, t, p]) => <div className="howto__i" key={t}><span className="howto__ic"><SIcon name={ic as "bus"} /></span><div><b>{t}</b><span>{p}</span></div></div>)}
          </div>
        </div>
      </section>
      <CtaBand url={d.event.symplaUrl} />
    </>
  );
}
