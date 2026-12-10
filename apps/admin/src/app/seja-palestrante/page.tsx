import type { Metadata } from "next";
import { IconSprite } from "@/components/ds/Icon";
import { DsRoot } from "@/components/admin/Theme";
import { SpeakerSignupPublic } from "@/components/admin/SpeakerSignupPublic";

/** Rota PÚBLICA do backoffice: não exige login (fora do grupo (painel)). PRD 7.1. */
export const metadata: Metadata = { title: "Cadastro de Palestrante · SmartSummit 2027", description: "Cadastro dos palestrantes do SmartSummit 2027." };

export default function SejaPalestrantePage() {
  return (
    <DsRoot>
      <IconSprite />
      <SpeakerSignupPublic />
    </DsRoot>
  );
}
