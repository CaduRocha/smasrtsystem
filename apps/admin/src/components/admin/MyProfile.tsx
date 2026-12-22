"use client";
import { useAdmin } from "@/components/admin/AdminContext";
import { DescList, PageHeader } from "@/components/ds/primitives";

/** "Meu perfil" de quem não administra usuários: só leitura (o banco também não deixa editar o próprio acesso). */
export function MyProfile() {
  const { user, role, event } = useAdmin();
  return (
    <>
      <PageHeader title="Meu perfil" description="Para mudar algum dado ou o seu acesso, fale com quem administra a edição." />
      <section className="panel" style={{ padding: "var(--space-400)" }}>
        <DescList cols={2} items={[
          { label: "Nome", value: user?.name },
          { label: "E-mail", value: user?.email },
          { label: "Perfil de acesso", value: role?.name },
          { label: "Edição", value: event?.name },
        ]} />
      </section>
    </>
  );
}
