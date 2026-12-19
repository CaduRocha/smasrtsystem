import { headers } from "next/headers";
import { CURRENT_EVENT_ID, publicDb as db } from "@/lib/data";
import { speakerSlug } from "@/lib/coupons";
import { ogHeight, speakerOgImage } from "@/lib/art/og";

/**
 * Imagem da prévia do link do palestrante (og:image): WhatsApp, LinkedIn e Facebook mostram a arte
 * do palestrante, e não a imagem da Sympla. Gerada no servidor a cada pedido, com os dados atuais.
 * Arte do FEED (vertical, a imagem em destaque no kit): a editada (arquivo enviado no admin) ou a automática.
 * 432 × 540: leve, porque o WhatsApp ignora imagens acima de ~300 KB na prévia.
 */
export const alt = "Arte do palestrante no SmartSummit 2027";
export const size = { width: 432, height: ogHeight("feed", 432) };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const speakers = await db.speakers.list({ eventId: CURRENT_EVENT_ID, status: "confirmado" });
  const s = speakers.find((x) => speakerSlug(x.name) === slug);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const feed = s?.assets.find((a) => a.kind === "feed" && a.status === "aprovada" && a.mode === "upload" && a.url);
  return speakerOgImage({
    name: s?.name ?? "SmartSummit 2027", role: s?.role ?? "", company: s?.company ?? "",
    kind: "feed", photoUrl: s?.photoUrl, uploadedUrl: feed?.url, origin, px: size.width,
  });
}
