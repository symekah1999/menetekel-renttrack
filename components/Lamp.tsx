"use client";

import { useEffect } from "react";

/**
 * The virtual light. On a computer it follows the pointer across polished
 * panels; on phones, in Calm mode and with reduced motion it stays top left.
 * It only sets two style variables: nothing in the app reads them.
 */
export default function Lamp() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (document.documentElement.hasAttribute("data-calm")) return;
        const el = (e.target as Element | null)?.closest?.<HTMLElement>(".hero-card, .kpi, .balance, .tcard, .sumbar, .side-card, .film-card, .auth-submit");
        if (!el) return;
        const b = el.getBoundingClientRect();
        el.style.setProperty("--lx", `${Math.round(e.clientX - b.left)}px`);
        el.style.setProperty("--ly", `${Math.round(e.clientY - b.top)}px`);
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
  return null;
}
