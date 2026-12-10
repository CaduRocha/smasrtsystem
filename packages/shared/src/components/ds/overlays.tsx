"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./Icon";
import { Button, IconButton, cx, useDismiss } from "./primitives";

/** Portal para dentro da raiz do produto (os estilos do HubSmart são escopados nela). */
function Portal({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<Element | null>(null);
  useEffect(() => setEl(document.querySelector("[data-ds-produto='hubsmart']") ?? document.body), []);
  return el ? createPortal(children, el) : null;
}

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open, onClose]);
}

export function Modal({ open, onClose, title, children, footer, role = "dialog", width }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; role?: "dialog" | "alertdialog"; width?: "md" | "lg";
}) {
  useEscape(open, onClose);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) setTimeout(() => box.current?.querySelector<HTMLElement>("[data-autofocus], .modal__f .btn--tertiary, input, button")?.focus(), 30);
  }, [open]);
  if (!open) return null;
  return (
    <Portal>
      <div className="scrim is-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <div className={cx("modal", width === "lg" && "modal--lg")} role={role} aria-modal="true" aria-labelledby="modal-t" ref={box}>
          <div className="modal__h">
            <h2 className="ds-text-backoffice-heading-lg" id="modal-t">{title}</h2>
            <IconButton icon="x" label="Fechar" onClick={onClose} />
          </div>
          <div className="modal__b ds-text-backoffice-body-md">{children}</div>
          {footer && <div className="modal__f">{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, text, confirmLabel = "Excluir", danger = true }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; text: ReactNode; confirmLabel?: string; danger?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} role="alertdialog"
      footer={<>
        <Button variant="tertiary" onClick={onClose} data-autofocus>Cancelar</Button>
        <Button variant={danger ? "danger" : "primary"} icon={danger ? "trash" : undefined} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</Button>
      </>}
    >
      <p className="muted">{text}</p>
    </Modal>
  );
}

/** Drawer de 480 pela direita (DS: sem véu no desktop; no celular cobre a tela). */
export function Drawer({ open, onClose, title, subtitle, children, footer, wide }: {
  open: boolean; onClose: () => void; title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEscape(open, onClose);
  if (!open) return null;
  return (
    <Portal>
      <aside className={cx("drawer is-in", wide && "drawer--wide")} role="dialog" aria-labelledby="drawer-t">
        <div className="drawer__h">
          <div>
            <h2 className="ds-text-backoffice-heading-lg" id="drawer-t">{title}</h2>
            {subtitle && <p className="ds-text-backoffice-body-sm muted">{subtitle}</p>}
          </div>
          <IconButton icon="x" label="Fechar" onClick={onClose} />
        </div>
        <div className="drawer__b ds-text-backoffice-body-md">{children}</div>
        {footer && <div className="drawer__f">{footer}</div>}
      </aside>
    </Portal>
  );
}

// ---------- Toast ----------
type ToastItem = { id: number; text: string; icon?: IconName; action?: { label: string; onClick: () => void } };
const ToastCtx = createContext<(text: string, opts?: Omit<ToastItem, "id" | "text">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, opts?: Omit<ToastItem, "id" | "text">) => {
    const id = Date.now() + Math.random();
    setItems((p) => [...p.slice(-2), { id, text, ...opts }]);
    setTimeout(() => setItems((p) => p.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div className="toast ds-text-backoffice-body-md" key={t.id}>
            {t.icon && <Icon name={t.icon} />}
            <span>{t.text}</span>
            {t.action && <button type="button" onClick={() => { t.action!.onClick(); setItems((p) => p.filter((x) => x.id !== t.id)); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------- Menu suspenso (⋮) ----------
export type MenuItem = { label: string; icon: IconName; onClick: () => void; danger?: boolean; disabled?: boolean; href?: string };
export function RowMenu({ items, label }: { items: MenuItem[]; label: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [open, close]);
  return (
    <div className="rowmenu-wrap" ref={ref}>
      <IconButton icon="dots-three-vertical" label={label} aria-haspopup="menu" aria-expanded={open} onClick={(e) => {
        e.stopPropagation();
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const h = items.length * 36 + 12;
        setPos({ top: window.innerHeight - r.bottom < h ? r.top - h - 4 : r.bottom + 4, left: Math.max(8, r.right - 220) });
        setOpen((o) => !o);
      }} />
      {open && (
        <div className="pop rowmenu ds-text-backoffice-body-md" role="menu" onClick={(e) => e.stopPropagation()} style={{ position: "fixed", top: pos.top, left: pos.left, right: "auto", width: 220 }}>
          {items.map((it) =>
            it.href ? (
              <a key={it.label} className="opt" role="menuitem" href={it.href} target="_blank" rel="noreferrer" onClick={close}>
                <Icon name={it.icon} size={16} />{it.label}
              </a>
            ) : (
              <button key={it.label} type="button" className={cx("opt", it.danger && "opt--danger")} role="menuitem" disabled={it.disabled} onClick={() => { close(); it.onClick(); }}>
                <Icon name={it.icon} size={16} />{it.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** Popover genérico preso a um gatilho (notificações, exportar…). */
export function Popover({ trigger, children, align = "right", width = 320 }: {
  trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right"; width?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, ref);
  return (
    <div className="popover-wrap" ref={ref}>
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && <div className="pop ds-text-backoffice-body-md" style={{ [align]: 0, width }}>{children(close)}</div>}
    </div>
  );
}
