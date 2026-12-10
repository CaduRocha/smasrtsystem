import type { Metadata } from "next";
import Link from "next/link";
import { getSiteData } from "@/lib/site-data";
import { PageHead, SIcon, SymplaButton } from "@/components/site/ui";
import { Faq, FAQ, SectionHead } from "@/components/site/sections";
import { TicketOffers } from "@/components/site/interactive";

export const metadata: Metadata = { title: "Inscrições", description: "Ingressos do SmartSummit 2027: Feira Normal e VIP, para 1 ou 2 dias. Venda oficial pela Sympla." };

const ROWS: [string, boolean, boolean][] = [
  ["Feira de negócios", true, true], ["Plenária e palcos paralelos", true, true], ["Certificado digital", true, true],
  ["Lugar reservado na Plenária", false, true], ["Lounge VIP com open food", false, true], ["Networking com palestrantes", false, true], ["Credenciamento expresso", false, true],
];

export default async function TicketsPage() {
  const d = await getSiteData();
  return (
    <>
      <PageHead crumb="Inscrições" title="Ingressos" lead="Escolha entre Feira Normal e VIP, para um ou dois dias. A compra é feita na Sympla, plataforma oficial de vendas do SmartSummit.">
        <div><SymplaButton url={d.event.symplaUrl} label="Ir para a Sympla" /></div>
      </PageHead>
      <section className="band">
        <div className="wrap">
          <TicketOffers tickets={d.tickets} url={d.event.symplaUrl} />
          <p className="muted" style={{ marginTop: 20, fontSize: 14, display: "flex", gap: 8, alignItems: "center" }}><SIcon name="info" />Pix, cartão em até 12x e boleto. Meia-entrada conforme a lei, com comprovação no credenciamento.</p>
        </div>
      </section>
      <section className="band band--mist" aria-labelledby="cmp-h">
        <div className="wrap">
          <SectionHead title={<span id="cmp-h">Feira Normal ou VIP?</span>} />
          <div style={{ overflowX: "auto", background: "#fff", borderRadius: 16, padding: "8px 16px" }}>
            <table className="cmp">
              <thead><tr><th scope="col">O que está incluído</th><th scope="col">Feira Normal</th><th scope="col">VIP</th></tr></thead>
              <tbody>{ROWS.map(([l, a, b]) => <tr key={l}><td>{l}</td>{[a, b].map((v, i) => <td key={i}>{v ? <SIcon name="check-circle" label="Incluído" /> : <span className="no" aria-label="Não incluído">—</span>}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </div>
      </section>
      <section className="band band--deep" id="grupos" aria-labelledby="grp-h">
        <div className="wrap split">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="eyebrow">Empresas</span>
            <h2 className="h-lg" id="grp-h">Grupos e camarotes</h2>
            <p className="lead">A partir de 10 ingressos, a sua empresa tem condição especial. São 8 camarotes de 10 a 16 lugares nos mezaninos, com serviço exclusivo.</p>
          </div>
          <div className="howto" style={{ color: "#fff" }}>
            {[["users", "Ingressos corporativos", "Desconto progressivo e nota fiscal única para a empresa."], ["armchair", "Camarotes", "8 camarotes nos mezaninos, com vista para o palco principal, open bar e recepção dedicada."], ["envelope-simple", "Fale com a gente", "comercial@smartsummit.exemplo"]].map(([ic, t, p]) => (
              <div className="howto__i" key={t} style={{ borderColor: "rgba(255,255,255,.14)" }}><span className="howto__ic"><SIcon name={ic as "users"} /></span><div><b>{t}</b><span style={{ color: "rgba(255,255,255,.75)" }}>{p}</span></div></div>
            ))}
            <div style={{ marginTop: 16 }}><Link className="sbtn sbtn--teal" href="/patrocinadores#seja">Pedir proposta<SIcon name="arrow-right" /></Link></div>
          </div>
        </div>
      </section>
      <section className="band" id="duvidas" aria-labelledby="faq-h">
        <div className="wrap">
          <SectionHead center title={<span id="faq-h">Dúvidas sobre ingressos</span>} />
          <Faq light items={FAQ.slice(5)} />
        </div>
      </section>
    </>
  );
}
