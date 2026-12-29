"use client";

import { useEffect } from "react";

const LIT = ".hero-card, .kpi, .balance, .tcard, .sumbar, .side-card, .film-card, .auth-submit, .slip, .feed-row";

/**
 * The virtual light, and the tilt of whatever lies under it. On a computer
 * both follow the pointer; on phones, in Calm mode and with reduced motion
 * everything stays level with the light top left.
 *
 * One listener for the whole app, one write per frame, and the panel is only
 * measured when the pointer enters it. It sets style variables that nothing
 * in the app reads.
 */
export default function Lamp() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, el: HTMLElement | null = null, box = { left: 0, top: 0, width: 1, height: 1 }, x = 0, y = 0;
    const level = () => { if (el) for (const v of ["--rx", "--ry", "--lx", "--ly", "--gx"]) el.style.removeProperty(v); el = null; };
    const draw = () => {
      raf = 0;
      if (!el) return;
      const px = (x - box.left) / box.width, py = (y - box.top) / box.height, s = el.style;
      s.setProperty("--lx", `${Math.round(x - box.left)}px`);
      s.setProperty("--ly", `${Math.round(y - box.top)}px`);
      s.setProperty("--ry", (Math.max(-1, Math.min(1, px * 2 - 1))).toFixed(3));
      s.setProperty("--rx", (Math.max(-1, Math.min(1, 1 - py * 2))).toFixed(3));
      s.setProperty("--gx", `${Math.round(px * 100)}%`);
    };
    const move = (e: PointerEvent) => {
      const over = document.documentElement.hasAttribute("data-calm") ? null : (e.target as Element | null)?.closest?.<HTMLElement>(LIT) ?? null;
      if (over !== el) {
        level();
        el = over;
        if (el) { const b = el.getBoundingClientRect(); box = { left: b.left, top: b.top, width: b.width || 1, height: b.height || 1 }; }
      }
      x = e.clientX; y = e.clientY;
      if (el && !raf) raf = requestAnimationFrame(draw);
    };
    const drop = () => level();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", drop, { passive: true, capture: true });
    document.documentElement.addEventListener("pointerleave", drop);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", drop, { capture: true });
      document.documentElement.removeEventListener("pointerleave", drop);
      cancelAnimationFrame(raf);
      level();
    };
  }, []);
  return null;
}
