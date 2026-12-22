"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ds/Icon";
import { IconButton, cx } from "@/components/ds/primitives";
import { siteUrl } from "@/lib/urls";
import { dateShort } from "@/lib/format";
import { useAdmin } from "./AdminContext";
import { BOTTOM_NAV, NAV } from "./nav";

/**
 * Navegação do celular (LACUNA DO DS: Bottom Navigation): atalhos fixos no rodapé
 * e o botão "Menu", que abre uma folha com todas as funcionalidades do perfil.
 */
export function BottomNav() {
  const path = usePathname();
  const { can, event } = useAdmin();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // girou o aparelho ou alargou a janela: o menu lateral volta e a folha fecha
    const mq = window.matchMedia("(min-width: 768px)");
    const wide = () => mq.matches && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", k);
    mq.addEventListener("change", wide);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", k);
      mq.removeEventListener("change", wide);
    };
  }, [open]);

  const sections = NAV.map((s) => ({ title: s.title, links: s.items.filter((i) => can(i.module)).flatMap((i) => (i.children ?? [i]).map((c) => ({ ...c, icon: i.icon }))) })).filter((s) => s.links.length);
  const shortcuts = BOTTOM_NAV.filter((s) => can(s.module));
  const inShortcuts = shortcuts.some((s) => s.href === path);

  return (
    <>
      <nav className="bnav ds-text-backoffice-body-sm" aria-label="Navegação principal">
        {shortcuts.map((s) => (
          <Link key={s.href} href={s.href} className="bnav__i" aria-current={!open && s.href === path ? "page" : undefined} onClick={() => setOpen(false)}>
            <Icon name={s.icon} />
            <span className="bnav__label">{s.label}</span>
          </Link>
        ))}
        <button type="button" className={cx("bnav__i", (open || !inShortcuts) && "is-on")} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <Icon name="list" />
          <span className="bnav__label">Menu</span>
        </button>
      </nav>
      {open && (
        <div className="msheet-scrim" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="msheet" role="dialog" aria-modal="true" aria-label="Todas as funcionalidades">
            <div className="msheet__h">
              <h2 className="ds-text-backoffice-heading-md">Todas as funcionalidades</h2>
              <IconButton icon="x" label="Fechar menu" onClick={() => setOpen(false)} />
            </div>
            <div className="msheet__b">
              {sections.map((s) => (
                <section key={s.title} aria-label={s.title}>
                  <h3 className="msheet__sec ds-text-backoffice-body-sm muted">{s.title}</h3>
                  <div className="msheet__grid">
                    {s.links.map((l) => (
                      <Link key={l.href} href={l.href} className="msheet__i ds-text-backoffice-body-sm" aria-current={l.href === path ? "page" : undefined} onClick={() => setOpen(false)}>
                        <Icon name={l.icon} />
                        <span>{l.label}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              ))}
              <a className="opt ds-text-backoffice-body-md" href={siteUrl("/")} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
                <Icon name="arrow-square-out" size={16} />Ver site público
              </a>
              {event && <p className="ds-text-backoffice-body-sm muted msheet__ver">Edição {event.year} · {dateShort(event.startDate)} a {dateShort(event.endDate)}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
