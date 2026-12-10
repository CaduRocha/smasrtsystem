import Link from "next/link";
import type { Sponsor, SponsorCategory, TicketCategory } from "@/lib/data/types";
import { SponsorLogo } from "@/components/art";
import { SIcon } from "./ui";
import { brl } from "@/lib/format";

const SIZE: Record<string, string> = { Master: "xl", Prime: "lg", "Smart Pro": "md", Smart: "md" };

export function SponsorWall({ sponsors, cats }: { sponsors: Sponsor[]; cats: SponsorCategory[] }) {
  return (
    <div>
      {cats.map((c) => {
        const list = sponsors.filter((s) => s.categoryId === c.id);
        if (!list.length) return null;
        return (
          <section className="tier" key={c.id} data-size={SIZE[c.name] ?? "sm"} aria-label={c.name}>
            <h3>{c.name}</h3>
            <div className="logos">
              {list.map((s) => (
                <a key={s.id} className="slogo-i" href={s.website} target="_blank" rel="noreferrer" title={s.company}>
                  {s.logoUrl ? <img src={s.logoUrl} alt={s.company} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <SponsorLogo name={s.company} style={s.logoStyle} />}
                </a>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export const FAQ: [string, string][] = [
  ["Onde será o evento?", "No ExpoRio Cidade Nova, R. Beatriz Larragoiti Lucas, s/n, Cidade Nova, Rio de Janeiro (RJ)."],
  ["Quais são os horários?", "Nos dois dias, o credenciamento abre às 08:00. A programação vai das 09:00 às 18:00 e a feira de negócios fecha às 19:00."],
  ["Como chegar?", "A estação Cidade Nova do metrô fica a poucos minutos a pé. Há bicicletário e pontos de embarque para carros de aplicativo na entrada principal."],
  ["O local tem estacionamento?", "Sim, estacionamento pago no próprio pavilhão, com vagas para pessoas com deficiência e idosos."],
  ["O local é acessível para PcD?", "Sim. Rampas, elevadores, banheiros adaptados, lugares reservados nos palcos e intérprete de Libras na Plenária."],
  ["Como funciona a emissão de nota fiscal do ingresso?", "A nota é emitida pela Sympla e enviada para o e-mail do comprador em até 5 dias úteis após a compra."],
  ["Posso alterar a titularidade do ingresso?", "Sim, pela própria Sympla, até 48 horas antes do início do evento."],
  ["Como retiro meu certificado?", "O certificado digital fica disponível na área do participante até 10 dias depois do evento, para quem fez o check-in."],
  ["Qual a diferença entre Feira Normal e VIP?", "O VIP inclui lounge com open food, lugar reservado na Plenária e networking com palestrantes. Veja a comparação completa em Inscrições."],
];

export function Faq({ items = FAQ, light }: { items?: [string, string][]; light?: boolean }) {
  return (
    <div className={`faq ${light ? "faq--light" : ""}`}>
      {items.map(([q, a], i) => (
        <details key={q} open={i === 0}>
          <summary>{q}<SIcon name="caret-down" /></summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  );
}

export function TicketCards({ tickets, url }: { tickets: TicketCategory[]; url: string }) {
  return (
    <div className="tickets">
      {tickets.map((t) => (
        <article key={t.id} className={`ticket ${t.kind === "VIP" ? "ticket--vip" : ""}`}>
          {(t.kind === "Feira" && t.days === 2) && <span className="ticket__badge">Mais vendido</span>}
          {(t.kind === "VIP" && t.days === 2) && <span className="ticket__badge">Experiência completa</span>}
          <span className="ticket__kind">{t.kind === "VIP" ? "VIP" : "Feira Normal"} · {t.days} {t.days === 1 ? "dia" : "dias"}</span>
          <h3 className="ticket__name">{t.kind === "VIP" ? "Acesso VIP" : "Acesso à feira e palcos"}</h3>
          <div className="ticket__price">{brl(t.price)}<small>/pessoa</small></div>
          <ul>{t.perks.map((p) => <li key={p}><SIcon name="check" />{p}</li>)}</ul>
          <a className={`sbtn ${t.kind === "VIP" ? "sbtn--teal" : "sbtn--purple"}`} href={url} target="_blank" rel="noreferrer">Comprar na Sympla<SIcon name="arrow-up-right" /></a>
        </article>
      ))}
    </div>
  );
}

export function SectionHead({ eyebrow, title, lead, link, center }: { eyebrow?: string; title: React.ReactNode; lead?: string; link?: { href: string; label: string }; center?: boolean }) {
  return (
    <div className={`sec-head ${center ? "center" : ""}`} style={center ? { justifyContent: "center" } : undefined}>
      <div className={center ? "center" : undefined}>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2 className="h-lg">{title}</h2>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {link && <Link className="slink" href={link.href}>{link.label}<SIcon name="arrow-right" /></Link>}
    </div>
  );
}
