"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Barra de rolagem horizontal espelhada no TOPO do Kanban (sincronizada com a de baixo),
 * mais arrastar o fundo do quadro com o mouse. Fica logo antes do elemento .kanban (irmão seguinte).
 */
export function KanbanNav() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [need, setNeed] = useState(false);

  useEffect(() => {
    const top = ref.current;
    const el = top?.nextElementSibling as HTMLElement | null;
    if (!top || !el) return;
    let lock = false;
    const fromBoard = () => { if (lock) return; lock = true; top.scrollLeft = el.scrollLeft; requestAnimationFrame(() => (lock = false)); };
    const fromTop = () => { if (lock) return; lock = true; el.scrollLeft = top.scrollLeft; requestAnimationFrame(() => (lock = false)); };
    const size = () => { setW(el.scrollWidth); setNeed(el.scrollWidth > el.clientWidth + 2); };
    size();
    el.addEventListener("scroll", fromBoard, { passive: true });
    top.addEventListener("scroll", fromTop, { passive: true });
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const watch = () => { Array.from(el.children).forEach((c) => ro.observe(c)); size(); };
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(el, { childList: true });
    // arrastar o fundo para os lados (os cards continuam arrastáveis entre colunas)
    let down: { x: number; left: number } | null = null;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest(".kcard, button, a, input, select")) return;
      down = { x: e.clientX, left: el.scrollLeft };
      el.classList.add("is-panning");
    };
    const onMove = (e: PointerEvent) => { if (down) el.scrollLeft = down.left - (e.clientX - down.x); };
    const onUp = () => { down = null; el.classList.remove("is-panning"); };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("scroll", fromBoard); top.removeEventListener("scroll", fromTop); ro.disconnect(); mo.disconnect();
      el.removeEventListener("pointerdown", onDown); window.removeEventListener("pointermove", onMove); window.removeEventListener("pointerup", onUp);
    };
  }, []);

  return (
    <div ref={ref} className="ktopscroll" style={need ? undefined : { visibility: "hidden", height: 0 }} aria-hidden>
      <div style={{ width: w, height: 1 }} />
    </div>
  );
}
