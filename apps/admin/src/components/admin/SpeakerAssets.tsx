"use client";
import type { AssetKind, AssetStatus, Speaker, SpeakerAsset } from "@/lib/data/types";
import { Icon } from "@/components/ds/Icon";
import { db } from "@/lib/data";
import { artFileName, artInput, downloadArt, useArt } from "@/lib/art/speaker-art";
import { StatusTag } from "./status";

export const ASSET_KINDS: { kind: AssetKind; short: string; label: string; size: string; ratio: string }[] = [
  { kind: "feed", short: "Feed", label: "Arte do feed", size: "1080 × 1350 px", ratio: "4 / 5" },
  { kind: "stories", short: "Stories", label: "Arte dos stories", size: "1080 × 1920 px", ratio: "9 / 16" },
  { kind: "site", short: "Site", label: "Arte do site", size: "1080 × 1080 px", ratio: "1 / 1" },
];
export const ASSET_STATUS_LABEL: Record<AssetStatus, string> = { pendente: "Pendente", gerada: "Gerada", aprovada: "Aprovada" };
export const assetOf = (s: Speaker, kind: AssetKind): SpeakerAsset => s.assets.find((a) => a.kind === kind) ?? { kind, status: "pendente", mode: "auto" };
/** Peças aprovadas (as que vão para o link público). */
export const assetsReady = (s: Speaker) => s.assets.filter((a) => a.status === "aprovada").length;
export const assetsPending = (s: Speaker) => s.assets.filter((a) => a.status === "pendente").length;

/** Miniatura: arquivo enviado (modo upload) ou a arte gerada automaticamente a partir da foto. */
export function AssetPreview({ s, a, ratio, talk, big }: { s: Speaker; a: SpeakerAsset; ratio: string; talk?: string; big?: boolean }) {
  const gen = useArt(a.status !== "pendente" && a.mode === "auto" ? artInput(s, a.kind, talk) : null, big ? 0.6 : 0.22);
  const src = a.mode === "upload" ? a.url : gen;
  if (a.status === "pendente") return <span className="art-prev art-prev--empty" style={{ aspectRatio: ratio }}><Icon name="sparkle" /></span>;
  return <span className="art-prev" style={{ aspectRatio: ratio }}>{src ? <img src={src} alt={`Arte ${a.kind} de ${s.name}`} /> : <span className="art-prev__load" aria-busy="true" />}</span>;
}

export const downloadAsset = (s: Speaker, a: SpeakerAsset, talk?: string) =>
  downloadArt(artInput(s, a.kind, talk), a.fileName ?? artFileName(s, a.kind), a.mode === "upload" ? a.url : undefined);

/** Uma peça: prévia, status e ações só com ícone (dica ao passar o mouse). */
export function AssetSlot({ s, kind, talk, onChange, onView, canEdit, compact }: {
  s: Speaker; kind: AssetKind; talk?: string; onChange: (patch: Partial<SpeakerAsset>, msg: string) => void; onView: (a: SpeakerAsset) => void; canEdit: boolean; compact?: boolean;
}) {
  const def = ASSET_KINDS.find((k) => k.kind === kind)!;
  const a = assetOf(s, kind);
  const id = `up_${s.id}_${kind}`;
  const has = a.status !== "pendente";
  const lbl = def.label.toLowerCase();
  return (
    <div className={`aslot ${compact ? "aslot--compact" : ""}`}>
      <button type="button" className="aslot__frame" onClick={() => onView(a)} disabled={!has} aria-label={`Ver ${lbl} de ${s.name}`} title={a.mode === "upload" ? a.fileName : has ? "Gerada automaticamente" : undefined}>
        <AssetPreview s={s} a={a} ratio={def.ratio} talk={talk} />
      </button>
      <div className="aslot__tx">
        <span className="ds-text-backoffice-label-md">{def.short}{!compact && <span className="ds-text-backoffice-body-sm muted"> · {def.size.replace(" px", "")}</span>}</span>
        <span className="row-g" style={{ gap: "var(--space-100)" }}>
          <StatusTag status={`art-${a.status}`} />
          {a.mode === "upload" && <span className="ds-text-backoffice-body-sm muted">arquivo</span>}
        </span>
        <span className="aslot__acts">
          {canEdit && a.mode === "auto" && (
            <button type="button" className="aib" data-tip={has ? "Gerar de novo" : "Gerar arte"} aria-label={`${has ? "Gerar de novo" : "Gerar"} ${lbl} de ${s.name}`}
              onClick={() => onChange({ status: "aprovada", mode: "auto" }, has ? `${def.label} de ${s.name} gerada de novo.` : `${def.label} de ${s.name} gerada e publicada.`)}>
              <Icon name="sparkle" size={16} />
            </button>
          )}
          {canEdit && a.status === "gerada" && (
            <button type="button" className="aib" data-tip="Publicar no link público" aria-label={`Publicar ${lbl} de ${s.name}`} onClick={() => onChange({ status: "aprovada" }, `${def.label} de ${s.name} publicada no link público.`)}>
              <Icon name="check" size={16} />
            </button>
          )}
          {canEdit && (
            <label className="aib" data-tip={a.mode === "upload" ? "Trocar arquivo" : "Substituir por arquivo"} htmlFor={id}>
              <Icon name="upload-simple" size={16} />
              <input id={id} type="file" accept="image/png,image/jpeg,image/webp" className="sr" aria-label={`Substituir ${lbl} de ${s.name} por um arquivo`} onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) db.uploadFile("speaker-art", f, "team").then((url) => onChange({ url, fileName: f.name, mode: "upload", status: "aprovada" }, `Arquivo enviado para ${lbl} de ${s.name}: já está no link público.`));
                e.target.value = "";
              }} />
            </label>
          )}
          {canEdit && a.mode === "upload" && (
            <button type="button" className="aib" data-tip="Voltar para a arte automática" aria-label={`Voltar ${lbl} de ${s.name} para a arte automática`} onClick={() => onChange({ mode: "auto", url: undefined, fileName: undefined, status: "aprovada" }, `${def.label} de ${s.name} voltou para a arte automática.`)}>
              <Icon name="arrows-clockwise" size={16} />
            </button>
          )}
          {has && (
            <button type="button" className="aib aib--primary" data-tip="Baixar arte" aria-label={`Baixar ${lbl} de ${s.name}`} onClick={() => downloadAsset(s, a, talk)}>
              <Icon name="download-simple" size={16} />
            </button>
          )}
        </span>
      </div>
    </div>
  );
}
