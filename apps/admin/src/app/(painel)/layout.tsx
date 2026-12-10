import { IconSprite } from "@/components/ds/Icon";
import { AdminShell } from "@/components/admin/Shell";
import { DsRoot } from "@/components/admin/Theme";

/** Raiz do produto HubSmart (DS: data-ds-produto/platform/brand/theme no mesmo elemento). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <DsRoot>
      <IconSprite />
      <AdminShell>{children}</AdminShell>
    </DsRoot>
  );
}
