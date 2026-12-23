import type { IconName } from "@/components/ds/Icon";
import type { ModuleKey } from "@/lib/data/types";

export type NavLink = { label: string; href: string; module: ModuleKey };
export type NavItem = NavLink & { icon: IconName; children?: NavLink[] };
export type NavSection = { title?: string; items: NavItem[] };

/** Menu do backoffice (PRD, seção 19). Só aparecem os módulos que o perfil pode ver. */
export const NAV: NavSection[] = [
  {
    title: "Gestão",
    items: [
      { label: "Dashboard", href: "/", icon: "squares-four", module: "dashboard" },
      { label: "Edições do evento", href: "/eventos", icon: "calendar-dots", module: "eventos" },
    ],
  },
  {
    title: "Conteúdo",
    items: [
      { label: "Palestrantes", href: "/palestrantes", icon: "microphone-stage", module: "palestrantes" },
      { label: "Palestras", href: "/palestras", icon: "presentation", module: "palestras" },
      { label: "Patrocinadores", href: "/patrocinadores", icon: "handshake", module: "patrocinadores" },
      { label: "Palcos", href: "/palcos", icon: "map-pin", module: "palcos" },
      { label: "Programação", href: "/programacao", icon: "calendar-blank", module: "programacao" },
      { label: "Contatos do site", href: "/contatos", icon: "envelope-simple", module: "site" },
    ],
  },
  {
    title: "Comercial",
    items: [
      { label: "Vendas de ingressos", href: "/vendas", icon: "ticket", module: "ingressos" },
      { label: "Camarotes", href: "/camarotes", icon: "armchair", module: "camarotes" },
    ],
  },
  {
    title: "Operação",
    items: [{ label: "Tarefas", href: "/tarefas", icon: "list-checks", module: "tarefas" }],
  },
  {
    title: "Administração",
    items: [
      { label: "Usuários e permissões", href: "/usuarios", icon: "users", module: "usuarios", children: [
        { label: "Usuários", href: "/usuarios", module: "usuarios" },
        { label: "Perfis e permissões", href: "/usuarios/perfis", module: "usuarios" },
      ] },
    ],
  },
];

/** Atalhos da barra inferior no celular. O restante fica no botão "Menu". */
export const BOTTOM_NAV: (NavLink & { icon: IconName })[] = [
  { label: "Dashboard", href: "/", icon: "squares-four", module: "dashboard" },
  { label: "Vendas", href: "/vendas", icon: "ticket", module: "ingressos" }, // sempre na barra: é o mais consultado no celular
  { label: "Palestrantes", href: "/palestrantes", icon: "microphone-stage", module: "palestrantes" },
  { label: "Programação", href: "/programacao", icon: "calendar-blank", module: "programacao" },
];

export const ALL_LINKS: (NavLink & { section: string; icon: IconName })[] = NAV.flatMap((s) =>
  s.items.flatMap((i) => (i.children ?? [i]).map((c) => ({ ...c, label: i.children ? `${i.label} · ${c.label}` : c.label, section: s.title ?? "", icon: i.icon }))),
);
