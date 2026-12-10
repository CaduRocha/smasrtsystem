"use client";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { db, CURRENT_EVENT_ID, IS_MOCK } from "@/lib/data";
import { currentUser } from "@/lib/auth";
import { useRouter } from "next/navigation";
import type { Action, AppUser, EventEdition, ModuleKey, Role } from "@/lib/data/types";

type Ctx = {
  event: EventEdition | null;
  events: EventEdition[];
  user: AppUser | null;
  role: Role | null;
  /** Permissão por módulo e ação. No Supabase, a mesma regra é aplicada por RLS (não só na interface). */
  can: (module: ModuleKey, action?: Action) => boolean;
  /** Nomes da equipe da edição (responsáveis de tarefas, comercial). */
  team: string[];
};
const AdminCtx = createContext<Ctx>({ event: null, events: [], user: null, role: null, can: () => true, team: [] });
export const useAdmin = () => useContext(AdminCtx);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<EventEdition[]>([]);
  const [user, setUser] = useState<AppUser | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const router = useRouter();
  const [team, setTeam] = useState<string[]>([]);
  useEffect(() => {
    (async () => {
      // Usuário logado: Supabase Auth (ou a usuária de demonstração no protótipo)
      const u = await currentUser();
      if (!u && !IS_MOCK) { router.replace("/login"); return; }
      const [evs, us] = await Promise.all([db.events.list(), db.users.list()]);
      setEvents(evs);
      setUser(u ?? null);
      setTeam(us.filter((x) => x.status !== "inativo" && (!u || x.eventId === u.eventId)).map((x) => x.name));
      if (u) setRole((await db.roles.get(u.roleId)) ?? null);
    })();
  }, [router]);
  const value = useMemo<Ctx>(() => ({
    events,
    event: events.find((e) => e.id === (user?.eventId ?? CURRENT_EVENT_ID)) ?? null,
    user, role, team,
    can: (m, a = "ver") => (role ? (role.permissions[m] ?? []).includes(a) : true),
  }), [events, user, role, team]);
  return <AdminCtx.Provider value={value}>{children}</AdminCtx.Provider>;
}

/** Edição em uso no backoffice (a do usuário; no protótipo, a 2027). */
export const EVENT_ID = CURRENT_EVENT_ID;
export const useTeam = () => useAdmin().team;
