"use client";
import { useMemo, useState } from "react";
import { db, IS_MOCK, ROLE_IDS } from "@/lib/data";
import type { AppUser } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID, useAdmin } from "@/components/admin/AdminContext";
import { DataTable, SearchInput, matchText } from "@/components/ds/DataTable";
import { Alert, Button, KpiPanel, PageHeader, Person, Tabs, Tag } from "@/components/ds/primitives";
import { ConfirmDialog, Drawer, RowMenu, useToast } from "@/components/ds/overlays";
import { Select, TextField } from "@/components/ds/fields";
import { MyProfile } from "@/components/admin/MyProfile";
import { StatusTag } from "@/components/admin/status";
import { useRouter } from "next/navigation";
import { num } from "@/lib/format";

/** Sem "Ver" em Usuários e permissões, a pessoa só enxerga o próprio perfil. */
export default function Page() {
  const { role, can } = useAdmin();
  if (!role) return null; // ainda carregando: não mostra nada antes de saber a permissão
  return can("usuarios") ? <UsersPage /> : <MyProfile />;
}

function UsersPage() {
  const toast = useToast();
  const router = useRouter();
  const { user: me, can } = useAdmin();
  const users = useCollection(db.users);
  const roles = useCollection(db.roles);
  const events = useCollection(db.events);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [onlyMine, setOnlyMine] = useState("2027");
  const [edit, setEdit] = useState<(Omit<AppUser, "id"> & { id?: string }) | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});
  const [off, setOff] = useState<AppUser | null>(null);
  const [del, setDel] = useState<AppUser | null>(null);
  const canDelete = (u: AppUser) => u.id !== me?.id && can("usuarios", "excluir");
  const [sending, setSending] = useState<string | null>(null);
  /** Quem nunca entrou ainda pode receber o convite de novo (o servidor recusa se já foi aceito). */
  const canInvite = (u: AppUser) => can("usuarios", "criar") && u.status !== "inativo" && (u.status === "convidado" || u.lastAccess === "Nunca acessou");
  /** Manda o e-mail de convite. Retorna a mensagem de erro, ou null se saiu. */
  const sendInvite = async (email: string, name: string): Promise<string | null> => {
    if (IS_MOCK) return null;
    try {
      const res = await fetch("/api/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name }) });
      if (res.ok) return null;
      return ((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `O convite não saiu (erro ${res.status}).`;
    } catch { return "O convite não saiu. Confira a sua conexão."; }
  };
  const resend = async (u: AppUser) => {
    if (sending) return;
    setSending(u.id);
    const error = await sendInvite(u.email, u.name);
    setSending(null);
    toast(error ?? `Convite reenviado para ${u.email}.`, { icon: error ? "warning" : "paper-plane-tilt" });
  };
  const roleName = (id: string) => roles.items.find((r) => r.id === id)?.name ?? "—";
  const evName = (id: string) => events.items.find((e) => e.id === id)?.name ?? "—";
  const rows = useMemo(() => users.items.filter((u) => matchText(q, u.name, u.email) && (!role || u.roleId === role) && (onlyMine === "todas" || u.eventId === EVENT_ID)), [users.items, q, role, onlyMine]);

  const save = async () => {
    if (!edit) return;
    const e: Record<string, string> = {};
    if (!edit.name.trim()) e.name = "Preencha o nome.";
    if (!/^\S+@\S+\.\S+$/.test(edit.email)) e.email = "E-mail inválido.";
    if (users.items.some((u) => u.email === edit.email && u.id !== edit.id)) e.email = "Já existe um usuário com este e-mail.";
    setErr(e);
    if (Object.keys(e).length) return;
    if (edit.id) { await users.update(edit.id, edit); toast("Usuário atualizado."); }
    else {
      const { id: _i, ...r } = edit;
      await users.create(r);
      // Supabase: o backoffice manda o convite (e-mail com link para criar a senha) pela rota /api/invite
      const error = await sendInvite(r.email, r.name);
      toast(error ? `Usuário cadastrado, mas: ${error}` : `Convite enviado para ${edit.email}.`, { icon: error ? "warning" : "paper-plane-tilt" });
    }
    setEdit(null);
  };

  /** Exclui o perfil e, no Supabase, também o login (rota /api/users, só no servidor). */
  const removeUser = async (u: AppUser) => {
    try {
      if (IS_MOCK) await users.remove(u.id);
      else {
        const res = await fetch(`/api/users/${u.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? `Erro ${res.status}`);
        await users.reload();
      }
      setEdit(null);
      toast(`${u.name} excluído.`, { icon: "check-circle" });
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não deu para excluir o usuário.", { icon: "warning-circle" });
    }
  };

  return (
    <>
      <PageHeader crumbs={[{ label: "Administração" }, { label: "Usuários e permissões" }]} title="Usuários e permissões" description="Cada usuário fica vinculado a uma edição e só acessa os dados dela."
        actions={can("usuarios", "criar") && <Button variant="primary" icon="user-plus" onClick={() => { setErr({}); setEdit({ name: "", email: "", status: "convidado", roleId: ROLE_IDS.marketing, eventId: EVENT_ID, lastAccess: "Nunca acessou" }); }}>Convidar usuário</Button>} />
      <Tabs label="Seções" value="usuarios" onChange={(v) => v === "perfis" && router.push("/usuarios/perfis")} items={[{ value: "usuarios", label: "Usuários", count: users.items.length }, { value: "perfis", label: "Perfis e permissões", count: roles.items.length }]} />
      <KpiPanel loading={users.loading} items={[
        { label: "Usuários na edição 2027", value: num(users.items.filter((u) => u.eventId === EVENT_ID).length) },
        { label: "Ativos", value: num(users.items.filter((u) => u.eventId === EVENT_ID && u.status === "ativo").length) },
        { label: "Convites pendentes", value: num(users.items.filter((u) => u.status === "convidado").length) },
      ]} />
      <DataTable label="Usuários" rows={rows} loading={users.loading} onRowClick={(u) => { setErr({}); setEdit({ ...u }); }}
        toolbar={<>
          <SearchInput value={q} onChange={setQ} placeholder="Buscar nome ou e-mail" />
          <Select label="Perfil" hideLabel size="sm" value={role} placeholder="Todos os perfis" options={[{ value: "", label: "Todos os perfis" }, ...roles.items.map((r) => ({ value: r.id, label: r.name }))]} onChange={setRole} />
          <Select label="Edição" hideLabel size="sm" value={onlyMine} options={[{ value: "2027", label: "Edição 2027" }, { value: "todas", label: "Todas as edições" }]} onChange={setOnlyMine} />
        </>}
        columns={[
          { key: "n", header: "Usuário", width: "30%", sortValue: (u) => u.name, render: (u) => <Person name={u.name} sub={u.email} /> },
          { key: "r", header: "Perfil", sortValue: (u) => roleName(u.roleId), render: (u) => roleName(u.roleId) },
          { key: "e", header: "Edição vinculada", render: (u) => (u.eventId === EVENT_ID ? <Tag tone="primary" icon={null}>{evName(u.eventId)}</Tag> : <Tag tone="neutral" icon="lock-simple">{evName(u.eventId)}</Tag>), hideOnMobile: true },
          { key: "l", header: "Último acesso", width: 150, render: (u) => u.lastAccess, hideOnMobile: true },
          { key: "s", header: "Status", width: 120, sortValue: (u) => u.status, render: (u) => <StatusTag status={u.status} label={u.status === "convidado" ? "Convidado" : undefined} /> },
          { key: "a", header: "", width: 64, render: (u) => <span className="act-cell" onClick={(e) => e.stopPropagation()}><RowMenu label={`Ações de ${u.name}`} items={[
            { label: "Editar", icon: "pencil-simple", disabled: !can("usuarios", "editar"), onClick: () => setEdit({ ...u }) },
            { label: "Reenviar convite", icon: "paper-plane-tilt", disabled: !canInvite(u) || sending === u.id, onClick: () => resend(u) },
            { label: u.status === "inativo" ? "Reativar" : "Desativar acesso", icon: u.status === "inativo" ? "check-circle" : "lock-simple", danger: u.status !== "inativo", disabled: u.id === me?.id || !can("usuarios", "editar"), onClick: () => (u.status === "inativo" ? (users.update(u.id, { status: "ativo" }), toast("Acesso reativado.")) : setOff(u)) },
            { label: "Excluir usuário", icon: "trash", danger: true, disabled: !canDelete(u), onClick: () => setDel(u) },
          ]} /></span> },
        ]} />
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? edit.name : "Convidar usuário"} subtitle={edit?.id ? edit.email : "A pessoa recebe um e-mail para criar a própria senha."}
        footer={<>{edit?.id && canDelete(edit as AppUser) && <Button variant="tertiary" icon="trash" className="grow" onClick={() => setDel(edit as AppUser)}>Excluir</Button>}<Button variant="tertiary" onClick={() => setEdit(null)}>Cancelar</Button>{(!edit?.id || can("usuarios", "editar")) && <Button variant="primary" icon={edit?.id ? undefined : "paper-plane-tilt"} onClick={save}>{edit?.id ? "Salvar" : "Enviar convite"}</Button>}</>}>
        {edit && <>
          <TextField label="Nome" value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} error={err.name} />
          <TextField label="E-mail" value={edit.email} onChange={(v) => setEdit({ ...edit, email: v })} error={err.email} readOnly={!!edit.id} help={edit.id ? "O e-mail é o login e não muda." : undefined} />
          <Select label="Perfil" value={edit.roleId} onChange={(v) => setEdit({ ...edit, roleId: v })} options={roles.items.map((r) => ({ value: r.id, label: r.name, hint: r.description }))} />
          <Select label="Edição vinculada" value={edit.eventId} onChange={(v) => setEdit({ ...edit, eventId: v })} options={events.items.map((e) => ({ value: e.id, label: e.name }))} help="O usuário só vê os dados desta edição. A regra também vale no banco (RLS), não só na tela." />
          {edit.id && <Select label="Status" value={edit.status} onChange={(v) => setEdit({ ...edit, status: v })} options={[{ value: "ativo", label: "Ativo" }, { value: "convidado", label: "Convidado" }, { value: "inativo", label: "Inativo" }]} />}
          <Alert tone="info" title="Sem senha guardada">O acesso usa convite por e-mail (Supabase Auth). Nenhuma senha é cadastrada ou vista pelo administrador.</Alert>
        </>}
      </Drawer>
      <ConfirmDialog open={!!off} onClose={() => setOff(null)} title="Desativar acesso?" confirmLabel="Desativar" text={<>{off?.name} perde o acesso ao backoffice na hora. O histórico de ações dele continua nos logs.</>}
        onConfirm={() => { if (off) { users.update(off.id, { status: "inativo" }); toast(`Acesso de ${off.name} desativado.`); } }} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Excluir usuário?" text={<><b>{del?.name}</b> ({del?.email}) perde o acesso e o login é apagado. Essa ação não pode ser desfeita. Para só bloquear o acesso, use “Desativar acesso”.</>}
        onConfirm={() => { if (del) removeUser(del); }} />
    </>
  );
}
