"use client";
import { siteUrl } from "@/lib/urls";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ds/Icon";
import { Avatar, IconButton, cx, useDismiss } from "@/components/ds/primitives";
import { Popover, ToastProvider } from "@/components/ds/overlays";
import { ALL_LINKS, NAV } from "./nav";
import { AdminProvider, useAdmin } from "./AdminContext";
import { ThemeSwitch, setThemePref, useTheme } from "./Theme";
import { db, IS_MOCK } from "@/lib/data";
import { IS_HML } from "@/lib/env";
import { signOut } from "@/lib/auth";
import type { Notification } from "@/lib/data/types";
import { dateShort } from "@/lib/format";

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href;
}

function Menu({ collapsed, onToggle, onNavigate }: { collapsed: boolean; onToggle: () => void; onNavigate: () => void }) {
  const path = usePathname();
  const { can, event } = useAdmin();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    // abre o grupo da página atual
    for (const s of NAV) for (const i of s.items) if (i.children?.some((c) => c.href === path)) setOpen((o) => ({ ...o, [i.label]: true }));
  }, [path]);
  return (
    <nav className={cx("menu", collapsed && "is-collapsed")} aria-label="Menu principal">
      <div className="menu__top">
        {!collapsed && (
          <Link href="/" className="logo ds-text-backoffice-heading-md" onClick={onNavigate}>
            SmartSummit<span className="logo__ev ds-text-backoffice-label-sm">Backoffice</span>
          </Link>
        )}
        <IconButton icon="sidebar-simple" label={collapsed ? "Expandir menu" : "Recolher menu"} onClick={onToggle} pressed={collapsed} />
      </div>
      <div className="menu__body ds-text-backoffice-body-md">
        {NAV.map((s) => {
          const items = s.items.filter((i) => can(i.module));
          if (!items.length) return null;
          return (
            <div key={s.title} style={{ display: "contents" }}>
              {s.title && <div className="msec ds-text-backoffice-body-sm" aria-hidden={collapsed || undefined}>{s.title}</div>}
              {items.map((i) => {
                const childActive = i.children?.some((c) => c.href === path);
                if (i.children && !collapsed) {
                  const isOpen = open[i.label] ?? false;
                  return (
                    <div key={i.label}>
                      <button type="button" className="mbtn" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [i.label]: !isOpen }))}>
                        <Icon name={i.icon} />
                        <span className="mbtn__label">{i.label}</span>
                        <Icon name="caret-down" size={16} className="caret" />
                      </button>
                      {isOpen && (
                        <div className="msubwrap">
                          {i.children.map((c) => (
                            <Link key={c.href} href={c.href} className="msub" aria-current={c.href === path ? "page" : undefined} onClick={onNavigate}>
                              <span className="msub__label">{c.label}</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }
                return (
                  <Link key={i.label} href={i.href} className="mbtn" title={collapsed ? i.label : undefined}
                    aria-current={isActive(path, i.href) || childActive ? "page" : undefined} onClick={onNavigate}>
                    <Icon name={i.icon} />
                    <span className="mbtn__label">{i.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="menu__foot ds-text-backoffice-body-md">
        <a className="mbtn" href={siteUrl("/")} target="_blank" rel="noreferrer" title={collapsed ? "Ver site público" : undefined}>
          <Icon name="arrow-square-out" />
          <span className="mbtn__label">Ver site público</span>
        </a>
        {!collapsed && event && <p className="ds-text-backoffice-body-sm muted menu__ver">Edição {event.year} · {dateShort(event.startDate)} a {dateShort(event.endDate)}</p>}
      </div>
    </nav>
  );
}

function EventSwitcher() {
  const { event, events, user } = useAdmin();
  const label: Record<string, string> = { "vendas-abertas": "Vendas abertas", planejamento: "Planejamento", realizado: "Realizado", arquivado: "Arquivado" };
  return (
    <Popover width={300} align="left" trigger={({ open, toggle }) => (
      <button type="button" className="evsw__btn ds-text-backoffice-label-md" aria-haspopup="listbox" aria-expanded={open} onClick={toggle}>
        <span className="evsw__dot" aria-hidden />
        {event?.name ?? "Carregando…"}
        <Icon name="caret-down" size={16} className="caret" />
      </button>
    )}>
      {() => (
        <div role="listbox" aria-label="Edição">
          <div className="pop__title ds-text-backoffice-body-sm">Edições</div>
          {events.map((e) => {
            const allowed = e.id === user?.eventId;
            return (
              <button key={e.id} type="button" className="opt" role="option" aria-selected={e.id === event?.id} disabled={!allowed}>
                <span className="opt__tx">
                  <span>{e.name}</span>
                  <span className="ds-text-backoffice-body-sm muted">{allowed ? label[e.status] : `${label[e.status]} · sem acesso para o seu usuário`}</span>
                </span>
                {!allowed && <Icon name="lock-simple" size={16} />}
              </button>
            );
          })}
          <p className="ds-text-backoffice-body-sm muted" style={{ padding: "var(--space-200) var(--space-300)" }}>Cada usuário acessa só a edição em que foi vinculado.</p>
        </div>
      )}
    </Popover>
  );
}

function Notifications() {
  const [items, setItems] = useState<Notification[]>([]);
  useEffect(() => { db.notifications.list().then(setItems); }, []);
  const unread = items.filter((n) => !n.read).length;
  const icon = { tarefa: "list-checks", prazo: "clock", agenda: "warning", vendas: "ticket", sistema: "info" } as const;
  return (
    <Popover width={360} trigger={({ open, toggle }) => (
      <button type="button" className="ib bell" aria-label={`Notificações, ${unread} novas`} aria-expanded={open} onClick={toggle}>
        <Icon name="bell" />
        {unread > 0 && <span className="bell__n" aria-hidden>{unread}</span>}
      </button>
    )}>
      {(close) => (
        <div>
          <div className="pop__title ds-text-backoffice-body-sm row-g" style={{ justifyContent: "space-between" }}>
            <span>Notificações</span>
            <button type="button" className="link ds-text-backoffice-label-sm" onClick={() => setItems((p) => p.map((n) => ({ ...n, read: true })))}>Marcar todas como lidas</button>
          </div>
          {items.map((n) => (
            <Link key={n.id} href={n.href ?? "#"} className="notif" onClick={() => { setItems((p) => p.map((x) => (x.id === n.id ? { ...x, read: true } : x))); close(); }}>
              <span className={cx("notif__dot", n.read && "is-read")} aria-hidden />
              <span className="notif__tx">
                <span className="ds-text-backoffice-label-md row-g"><Icon name={icon[n.kind]} size={16} />{n.title}</span>
                <span className="ds-text-backoffice-body-sm muted">{n.text}</span>
                <span className="ds-text-backoffice-body-sm muted">{n.at}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </Popover>
  );
}

function ThemeToggle() {
  const t = useTheme();
  return <IconButton icon={t === "dark" ? "sun" : "moon"} label={t === "dark" ? "Usar tema claro" : "Usar tema escuro"} onClick={() => setThemePref(t === "dark" ? "light" : "dark")} />;
}

function UserMenu() {
  const { user, role } = useAdmin();
  const router = useRouter();
  return (
    <Popover width={300} trigger={({ open, toggle }) => (
      <button type="button" className="user ds-text-backoffice-label-md" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
        <Avatar name={user?.name ?? "?"} />
        <span className="user__name">{user?.name}</span>
        <Icon name="caret-down" size={16} className="caret" />
      </button>
    )}>
      {(close) => (
        <div role="menu">
          <div className="pop__title ds-text-backoffice-body-sm">{role?.name}{IS_MOCK ? " · sessão simulada" : ""}</div>
          <div className="pop__theme"><span className="ds-text-backoffice-label-sm muted">Tema</span><ThemeSwitch /></div>
          <Link href="/usuarios" className="opt" role="menuitem" onClick={close}><Icon name="user-circle" size={16} />Meu perfil</Link>
          <a href={siteUrl("/")} target="_blank" rel="noreferrer" className="opt" role="menuitem" onClick={close}><Icon name="globe" size={16} />Ver site público</a>
          <button type="button" className="opt" role="menuitem" onClick={async () => { close(); await signOut(); router.push("/login"); }}><Icon name="sign-out" size={16} />Sair</button>
        </div>
      )}
    </Popover>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setNavOpen(false), [path]);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px) and (max-width: 1039px)");
    const f = () => setCollapsed(mq.matches);
    f();
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const toggle = useMemo(() => () => {
    if (window.matchMedia("(max-width: 767px)").matches) setNavOpen(false);
    else setCollapsed((c) => !c);
  }, []);
  return (
    <AdminProvider>
      <ToastProvider>
        <div className={cx("shell", navOpen && "is-nav-open")} onClick={(e) => { if (navOpen && e.target === e.currentTarget) setNavOpen(false); }}>
          <Menu collapsed={collapsed && !navOpen} onToggle={toggle} onNavigate={() => setNavOpen(false)} />
          <div className="work">
            <header className="topbar">
              <div className="topbar__l">
                <IconButton icon="list" label="Abrir menu" className="menu-toggle" onClick={() => setNavOpen(true)} />
                <EventSwitcher />
              </div>
              <div className="topbar__right">
                {IS_MOCK && <span className="mockseal ds-text-backoffice-label-sm" title="Protótipo navegável com dados fictícios. Nada é gravado em banco."><Icon name="warning-diamond" /><span className="mockseal__tx">Protótipo · dados fictícios</span></span>}
                {!IS_MOCK && IS_HML && <span className="mockseal ds-text-backoffice-label-sm" title="Banco de homologação: dados de teste. O que muda aqui não vai para produção."><Icon name="warning-diamond" /><span className="mockseal__tx">Homologação</span></span>}
                <ThemeToggle />
                <Notifications />
                <UserMenu />
              </div>
            </header>
            <main className="main ds-text-backoffice-body-md" id="conteudo">{children}</main>
          </div>
        </div>
      </ToastProvider>
    </AdminProvider>
  );
}
