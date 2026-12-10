import type { Metadata } from "next";
import { IconSprite } from "@/components/ds/Icon";
import { LoginScreen } from "@/components/admin/LoginScreen";
import { DsRoot } from "@/components/admin/Theme";

export const metadata: Metadata = { title: "Entrar · SmartSummit 2027", robots: { index: false } };

export default function LoginPage() {
  return (
    <DsRoot>
      <IconSprite />
      <LoginScreen />
    </DsRoot>
  );
}
