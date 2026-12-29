"use client";

import { useEffect, useRef } from "react";
import { calmStored } from "@/lib/motion";

const LIT = ".hero-card, .kpi, .balance, .tcard, .sumbar, .side-card, .film-card, .auth-submit, .slip, .feed-row, .plate, .cmdk";

/**
 * The lamp. On a computer it drifts after the pointer: the pool of light on
 * the table and on the hero moves, the panel underneath
 * tilts, and seals and the gauge are lit from where the pointer is. On phones,
 * in Calm mode and with reduced motion it stays top left.
 *
 * One listener and at most one write per frame; it rests as soon as the light
 * has caught up. The two pools of light are their own small layers and are
 * moved with a transform, so nothing on the page is restyled or repainted.
 *
 * It also gives switches, tabs and sliders a small click on phones that can
 * vibrate. Nothing in the app reads anything set here.
 */
export default function Lamp() {
  const pool = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = 0;
    const click = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (still || calmStored() || !t?.closest?.('input[type="checkbox"], input[type="range"], .seg button, .rtabs button')) return;
      if (e.type === "click" && !t.closest(".seg button, .rtabs button")) return;
      const now = performance.now();
      if (now - last < 40) return;
      last = now;
      try { navigator.vibrate?.(6); } catch { /* not supported */ }
    };
    document.addEventListener("input", click, { passive: true });
    document.addEventListener("click", click, { passive: true });
    const offClick = () => { document.removeEventListener("input", click); document.removeEventListener("click", click); };
    if (still || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return offClick;

    let raf = 0, el: HTMLElement | null = null, box = { left: 0, top: 0, width: 1, height: 1 }, x = 0, y = 0;
    let mx = 0, my = 0, bulb: { host: Element; left: number; top: number } | null = null;
    const lamp = () => document.getElementById("fx-lamp");
    const level = () => { if (el) for (const v of ["--rx", "--ry", "--lx", "--ly", "--gx"]) el.style.removeProperty(v); el = null; bulb = null; };
    const draw = () => {
      raf = 0;
      const tx = x / window.innerWidth, ty = y / window.innerHeight;
      mx += (tx - mx) * 0.16; my += (ty - my) * 0.16;
      if (pool.current) pool.current.style.transform = `translate3d(${(mx * window.innerWidth * 0.34).toFixed(1)}px, ${(my * window.innerHeight * 0.26).toFixed(1)}px, 0)`;
      const hero = document.querySelector<HTMLElement>(".hero-pool");
      if (hero) hero.style.transform = `translate3d(${(mx * window.innerWidth * 0.62).toFixed(1)}px, ${(my * 300).toFixed(1)}px, 0)`;
      if (el) {
        const plate = el.classList.contains("hero-card"); // large: its light is the pool, not its variables
        const px = (x - box.left) / box.width, py = (y - box.top) / box.height, s = el.style;
        if (!plate) {
        s.setProperty("--lx", `${Math.round(x - box.left)}px`);
        s.setProperty("--ly", `${Math.round(y - box.top)}px`);
        s.setProperty("--ry", Math.max(-1, Math.min(1, px * 2 - 1)).toFixed(3));
        s.setProperty("--rx", Math.max(-1, Math.min(1, 1 - py * 2)).toFixed(3));
        s.setProperty("--gx", `${Math.round(px * 100)}%`);
        }
        if (bulb) { const l = lamp(); l?.setAttribute("x", String(Math.round(x - bulb.left))); l?.setAttribute("y", String(Math.round(y - bulb.top))); }
      }
      if (Math.abs(tx - mx) + Math.abs(ty - my) > 0.002) raf = requestAnimationFrame(draw);
    };
    const move = (e: PointerEvent) => {
      if (document.documentElement.hasAttribute("data-calm")) { level(); return; }
      const over = (e.target as Element | null)?.closest?.<HTMLElement>(LIT) ?? null;
      if (over !== el) {
        level();
        el = over;
        if (el) {
          const b = el.getBoundingClientRect(); box = { left: b.left, top: b.top, width: b.width || 1, height: b.height || 1 };
          const host = el.querySelector(".slip-seal, .ring svg");
          if (host) { const h = host.getBoundingClientRect(); bulb = { host, left: h.left, top: h.top }; }
        }
      }
      x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const drop = () => level();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", drop, { passive: true, capture: true });
    document.documentElement.addEventListener("pointerleave", drop);
    return () => {
      offClick();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", drop, { capture: true });
      document.documentElement.removeEventListener("pointerleave", drop);
      cancelAnimationFrame(raf);
      level();
    };
  }, []);
  return <div className="lamp-pool" ref={pool} aria-hidden />;
}
