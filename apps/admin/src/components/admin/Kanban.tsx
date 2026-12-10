"use client";
import { useState, type ReactNode } from "react";
import { Count, cx } from "@/components/ds/primitives";
import { Icon, type IconName } from "@/components/ds/Icon";
import { KanbanNav } from "./KanbanNav";

export type KCol = { id: string; label: string; icon?: IconName; hint?: string };

/**
 * Kanban genérico do backoffice (mesmo visual do CRM): arrastar e soltar entre colunas
 * e setas ← → no card focado para mover sem mouse.
 */
export function Kanban<T extends { id: string }>({ cols, items, colOf, onMove, onOpen, card, label, sum }: {
  cols: KCol[]; items: T[]; colOf: (t: T) => string; onMove: (id: string, col: string) => void; onOpen: (t: T) => void;
  card: (t: T) => ReactNode; label: (t: T) => string; sum?: (list: T[]) => ReactNode;
}) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  return (
    <>
    <KanbanNav />
    <div className="kanban ds-text-backoffice-body-md">
      {cols.map((c, ci) => {
        const list = items.filter((t) => colOf(t) === c.id);
        return (
          <section key={c.id} className={cx("kcol", over === c.id && "is-over")} aria-label={c.label}
            onDragOver={(e) => { e.preventDefault(); setOver(c.id); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); if (drag) onMove(drag, c.id); setDrag(null); setOver(null); }}>
            <div className="kcol__h">{c.icon && <Icon name={c.icon} size={16} />}<h2 className="ds-text-backoffice-heading-sm">{c.label}</h2><Count>{list.length}</Count></div>
            <div className="kcol__sum ds-text-backoffice-body-sm">{sum ? sum(list) : c.hint}</div>
            <div className="kcol__body">
              {list.map((t) => (
                <button key={t.id} type="button" draggable className={cx("kcard", drag === t.id && "is-drag")}
                  onDragStart={(e) => { setDrag(t.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDrag(null); setOver(null); }}
                  onClick={() => onOpen(t)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" && ci < cols.length - 1) { e.preventDefault(); onMove(t.id, cols[ci + 1].id); }
                    if (e.key === "ArrowLeft" && ci > 0) { e.preventDefault(); onMove(t.id, cols[ci - 1].id); }
                  }}
                  aria-label={`${label(t)}. Use as setas para mudar de coluna.`}>
                  {card(t)}
                </button>
              ))}
              {list.length === 0 && <div className="kcol__empty ds-text-backoffice-body-sm">Arraste um card para cá</div>}
            </div>
          </section>
        );
      })}
    </div>
    </>
  );
}
