import { headers } from "next/headers";
import { CURRENT_EVENT_ID, publicDb as db } from "@/lib/data";
import { speakerSlug } from "@/lib/coupons";
import { speakerOgImage } from "@/lib/art/og";

/**
 * Imagem da prévia do link do palestrante (og:image): WhatsApp, LinkedIn e Facebook mostram a arte
 * do palestrante, e não a imagem da Sympla. Gerada no servidor a cada pedido, com os dados atuais.
 * 500 × 500 (cerca de 220 KB): o WhatsApp ignora imagens acima de ~300 KB na prévia.
 */
export const alt = "Arte do palestrante no SmartSummit 2027";
export const size = { width: 500, height: 500 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const speakers = await db.speakers.list({ eventId: CURRENT_EVENT_ID, status: "confirmado" });
  const s = speakers.find((x) => speakerSlug(x.name) === slug);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const site = s?.assets.find((a) => a.kind === "site" && a.status === "aprovada" && a.mode === "upload" && a.url);
  return speakerOgImage({
    name: s?.name ?? "SmartSummit 2027", role: s?.role ?? "", company: s?.company ?? "",
    photoUrl: s?.photoUrl, uploadedUrl: site?.url, origin, px: size.width,
  });
}
