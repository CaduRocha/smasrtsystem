"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { db, ROLE_IDS } from "@/lib/data";
import { ACTIONS, MODULES, type Action, type ModuleKey, type Role } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { useAdmin } from "@/components/admin/AdminContext";
import { MyProfile } from "@/components/admin/MyProfile";
import { Alert, Button, Checkbox, Count, PageHeader, Tabs, Tag } from "@/components/ds/primitives";
import { ConfirmDialog, Modal, useToast } from "@/components/ds/overlays";
import { TextArea, TextField } from "@/components/ds/fields";

const MOD_LABEL: Record<ModuleKey, string> = {
  dashboard: "Dashboard", eventos: "Edições do evento", site: "Site", palestrantes: "Palestrantes", palestras: "Palestras", patrocinadores: "Patrocinadores",
  palcos: "Palcos", programacao: "Programação", ingressos: "Vendas de ingressos", camarotes: "Camarotes", tarefas: "Tarefas", usuarios: "Usuários e permissões",
};
const ACT_LABEL: Record<Action, string> = { ver: "Ver", criar: "Criar", editar: "Editar", excluir: "Excluir", importar: "Importar", exportar: "Exportar", publicar: "Publicar" };
// ações que não fazem sentido em certos módulos
const NA: Partial<Record<ModuleKey, Action[]>> = { dashboard: ["criar", "editar", "excluir", "importar", "publicar"], tarefas: ["publicar", "importar"], usuarios: ["publicar", "importar"], camarotes: ["publicar", "importar"], ingressos: ["publicar", "criar"], palcos: ["publicar", "importar"], eventos: ["importar"] };

/** Sem "Ver" em Usuários e permissões, a pessoa só enxerga o próprio perfil. */
export default function Page() {
  const { role, can } = useAdmin();
  if (!role) return null; // ainda carregando: não mostra nada antes de saber a permissão
  return can("usuarios") ? <RolesPage /> : <MyProfile />;
}

function RolesPage() {
  const canEdit = useAdmin().can("usuarios", "editar");
  const toast = useToast();
  const router = useRouter();
  const roles = useCollection(db.roles);
  const users = useCollection(db.users);
  const [sel, setSel] = useState<string>(ROLE_IDS.marketing);
  const [draft, setDraft] = useState<Role | null>(null);
  const [dirty, setDirty] = useState(false);
  const [creating, setCreating] = useState<{ name: string; description: string } | null>(null);
  const [del, setDel] = useState(false);
  useEffect(() => { const r = roles.items.find((x) => x.id === sel); if (r) { setDraft(structuredClone(r)); setDirty(false); } }, [sel, roles.items]);

  const has = (m: ModuleKey, a: Action) => draft?.permissions[m]?.includes(a) ?? false;
  const toggle = (m: ModuleKey, a: Action, v: boolean) => {
    if (!draft) return;
    let list = new Set(draft.permissions[m] ?? []);
    if (v) { list.add(a); list.add("ver"); } else { list.delete(a); if (a === "ver") list = new Set(); }
    setDraft({ ...draft, permissions: { ...draft.permissions, [m]: [...list] } });
    setDirty(true);
  };
  const rowAll = (m: ModuleKey) => {
    const avail = ACTIONS.filter((a) => !NA[m]?.includes(a));
    const on = avail.filter((a) => has(m, a)).length;
    return on === 0 ? false : on === avail.length ? true : "mixed";
  };
  const isAdmin = draft?.id === ROLE_IDS.admin;

  return (
    <>
      <PageHeader crumbs={[{ label: "Administração" }, { label: "Usuários e permissões", href: "/usuarios" }, { label: "Perfis" }]} title="Usuários e permissões"
        description="Controle por módulo e por ação. O menu mostra só os módulos que o perfil pode ver."
        actions={canEdit && <Button variant="primary" icon="plus" onClick={() => setCreating({ name: "", description: "" })}>Novo perfil</Button>} />
      <Tabs label="Seções" value="perfis" onChange={(v) => v === "usuarios" && router.push("/usuarios")} items={[{ value: "usuarios", label: "Usuários", count: users.items.length }, { value: "perfis", label: "Perfis e permissões", count: roles.items.length }]} />
      <div className="perm-layout">
        <section className="panel rolelist ds-text-backoffice-body-md" aria-label="Perfis">
          {roles.items.map((r) => (
            <button key={r.id} type="button" className="rolebtn" aria-current={r.id === sel} onClick={() => { if (dirty) toast("Alterações não salvas foram descartadas."); setSel(r.id); }}>
              <span className="row-g" style={{ justifyContent: "space-between" }}><span className="rolebtn__n ds-text-backoffice-label-md">{r.name}</span><Count>{users.items.filter((u) => u.roleId === r.id).length}</Count></span>
              <span className="ds-text-backoffice-body-sm muted">{r.description}</span>
            </button>
          ))}
        </section>
        <section className="panel perm ds-text-backoffice-body-md" aria-label={`Permissões de ${draft?.name ?? ""}`}>
          <div className="ph">
            <div><h2 className="ds-text-backoffice-heading-md">{draft?.name}</h2><p className="ds-text-backoffice-body-sm muted">{draft?.system ? "Perfil inicial do sistema · pode ser ajustado" : "Perfil personalizado"}</p></div>
            {canEdit && !draft?.system && <Button size="sm" variant="tertiary" icon="trash" onClick={() => setDel(true)}>Excluir perfil</Button>}
            {canEdit && <Button size="sm" variant="primary" disabled={!dirty || isAdmin} onClick={async () => { if (draft) { await roles.update(draft.id, draft); setDirty(false); toast(`Permissões de ${draft.name} salvas.`, { icon: "check-circle" }); } }}>Salvar permissões</Button>}
          </div>
          {isAdmin && <div className="pbody"><Alert tone="info" title="Administrador da edição tem acesso total">Para garantir que sempre exista alguém capaz de gerenciar a edição, este perfil não pode ser reduzido.</Alert></div>}
          <div className="tbl-scroll">
            <table className="tbl tbl--compact" style={{ minWidth: 820 }}>
              <thead><tr><th className="ds-text-backoffice-heading-sm" style={{ width: 200 }}>Módulo</th><th className="ds-text-backoffice-heading-sm" style={{ width: 64 }}>Tudo</th>{ACTIONS.map((a) => <th key={a} className="ds-text-backoffice-heading-sm">{ACT_LABEL[a]}</th>)}</tr></thead>
              <tbody>
                {MODULES.map((m) => (
                  <tr key={m}>
                    <td>{MOD_LABEL[m]}</td>
                    <td>{!isAdmin && <Checkbox label={`Tudo em ${MOD_LABEL[m]}`} checked={rowAll(m)} onChange={(v) => ACTIONS.filter((a) => !NA[m]?.includes(a)).forEach((a) => toggle(m, a, v))} />}</td>
                    {ACTIONS.map((a) => (
                      <td key={a}>{NA[m]?.includes(a) ? <span className="muted" aria-label="Não se aplica">—</span> : isAdmin ? <Checkbox label={`${ACT_LABEL[a]} ${MOD_LABEL[m]}`} checked onChange={() => {}} /> : <Checkbox label={`${ACT_LABEL[a]} ${MOD_LABEL[m]}`} checked={has(m, a)} onChange={(v) => toggle(m, a, v)} />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pf"><span className="pf__msg row-g">{dirty ? <Tag tone="caution">Alterações não salvas</Tag> : "Marcar qualquer ação também marca Visualizar. CPF e dados pessoais exigem Editar em Palestrantes."}</span></div>
        </section>
      </div>
      <Modal open={!!creating} onClose={() => setCreating(null)} title="Novo perfil"
        footer={<><Button variant="tertiary" onClick={() => setCreating(null)}>Cancelar</Button><Button variant="primary" disabled={!creating?.name.trim()} onClick={async () => {
          if (!creating) return;
          const r = await roles.create({ name: creating.name, description: creating.description || "Perfil personalizado.", system: false, permissions: { dashboard: ["ver"] } });
          setSel(r.id); setCreating(null); toast("Perfil criado. Agora marque as permissões.");
        }}>Criar perfil</Button></>}>
        {creating && <>
          <TextField label="Nome do perfil" value={creating.name} onChange={(v) => setCreating({ ...creating, name: v })} placeholder="Ex.: Curadoria de conteúdo" />
          <TextArea label="Descrição" optional value={creating.description} onChange={(v) => setCreating({ ...creating, description: v })} max={160} />
        </>}
      </Modal>
      <ConfirmDialog open={del} onClose={() => setDel(false)} title="Excluir perfil?" text={users.items.some((u) => u.roleId === sel) ? "Há usuários neste perfil. Mude o perfil deles antes de excluir." : `O perfil ${draft?.name} será excluído.`}
        danger={!users.items.some((u) => u.roleId === sel)} confirmLabel={users.items.some((u) => u.roleId === sel) ? "Entendi" : "Excluir"}
        onConfirm={() => { if (!users.items.some((u) => u.roleId === sel)) { roles.remove(sel); setSel(ROLE_IDS.marketing); toast("Perfil excluído."); } }} />
    </>
  );
}
