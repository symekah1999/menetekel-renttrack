"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const TAU = Math.PI * 2, pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`;

/** A golden spiral: quarter turns, each radius 1/phi of the last, with its construction squares. */
function spiral() {
  let d = "", sq = "", x = 0, y = 0, s = 233, w = 377, h = 233;
  for (let i = 0; i < 9; i++) {
    const k = i % 4;
    if (k === 0) { sq += `M${x} ${y}h${s}v${s}h-${s}z`; d += `M${x} ${y + s}A${s} ${s} 0 0 1 ${x + s} ${y}`; x += s; w -= s; }
    if (k === 1) { sq += `M${x} ${y}h${s}v${s}h-${s}z`; d += `M${x} ${y}A${s} ${s} 0 0 1 ${x + s} ${y + s}`; y += s; h -= s; }
    if (k === 2) { sq += `M${x + w - s} ${y}h${s}v${s}h-${s}z`; d += `M${x + w} ${y}A${s} ${s} 0 0 1 ${x + w - s} ${y + s}`; w -= s; }
    if (k === 3) { sq += `M${x} ${y + h - s}h${s}v${s}h-${s}z`; d += `M${x + s} ${y + h}A${s} ${s} 0 0 1 ${x} ${y + h - s}`; h -= s; }
    s = Math.min(w, h);
  }
  return { d, sq };
}
const GOLD = spiral();

const R = 190, FIELD = 24;

/**
 * The drafting plate behind the app: axes, a polar reticle, a golden spiral
 * and the formulas the app itself works by. On a computer a small patch of
 * the grid answers the pointer: crossings light up and the field lines lean.
 * It is one 380-pixel canvas that is only redrawn while the pointer moves.
 * All of it sits behind the page and is hidden from screen readers.
 */
export default function Drafting() {
  const home = usePathname() === "/dashboard";
  const canvas = useRef<HTMLCanvasElement>(null), xy = useRef<HTMLSpanElement>(null), mark = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 901px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = canvas.current, g = cv?.getContext("2d");
    if (!cv || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = R * 2 * dpr;
    let raf = 0, x = 0, y = 0, ink = "", told = 0, covered = false;
    const draw = () => {
      raf = 0;
      if (document.documentElement.hasAttribute("data-calm")) { cv.style.opacity = "0"; return; }
      ink ||= getComputedStyle(cv).color;
      const t = performance.now();
      if (xy.current && t - told > 90) { told = t; xy.current.textContent = `X ${String(Math.round(x)).padStart(4, "0")}  Y ${String(Math.round(y)).padStart(4, "0")}`; }
      if (mark.current) mark.current.style.transform = `translate3d(${x}px, 0, 0)`;
      // Nothing to draw while a solid panel is under the pointer: the plate is hidden there.
      cv.style.opacity = covered ? "0" : "1";
      if (covered) return;
      cv.style.transform = `translate3d(${x - R}px, ${y - R}px, 0)`;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, R * 2, R * 2);
      g.strokeStyle = g.fillStyle = ink; g.lineWidth = 1.2; g.lineCap = "round";
      const ox = Math.ceil((x - R) / FIELD) * FIELD - (x - R), oy = Math.ceil((y - R) / FIELD) * FIELD - (y - R);
      for (let py = oy; py < R * 2; py += FIELD) for (let px = ox; px < R * 2; px += FIELD) {
        const dx = px - R, dy = py - R, d = Math.hypot(dx, dy);
        if (d > R - 6) continue;
        const near = 1 - d / R, a = Math.atan2(dy, dx) + Math.PI / 2 * (1 - near) - 0.4, l = 3 + near * 5;
        g.globalAlpha = near * near * 0.85;
        const cx = Math.cos(a) * l, cy = Math.sin(a) * l;
        g.beginPath(); g.moveTo(px - cx, py - cy); g.lineTo(px + cx, py + cy); g.stroke();
        g.beginPath(); g.arc(px + cx, py + cy, 1.5, 0, TAU); g.fill();
      }
    };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; covered = !!(e.target as Element | null)?.closest?.(".card, .hero-card, .stage-wrap, .side, .sheet, .tbl-wrap, .kpi, .sumbar, .tcard"); if (!raf) raf = requestAnimationFrame(draw); };
    const gone = () => { cv.style.opacity = "0"; };
    const theme = new MutationObserver(() => { ink = ""; });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", gone);
    return () => { window.removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", gone); theme.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className={`drafting ${home ? "dr-home" : ""}`} aria-hidden>
      <svg className="dr-polar" viewBox="-320 -320 640 640" focusable="false">
        {[60, 110, 160, 210, 260, 310].map((r, i) => <circle key={r} r={r} strokeDasharray={i % 2 ? "2 5" : undefined} />)}
        <path d={Array.from({ length: 12 }, (_, i) => `M${pt(60, i * TAU / 12)}L${pt(310, i * TAU / 12)}`).join("")} opacity="0.6" />
        <path d={Array.from({ length: 120 }, (_, i) => `M${pt(310, i * TAU / 120)}L${pt(i % 10 ? 303 : 294, i * TAU / 120)}`).join("")} />
        <path className="dr-axis" d="M-320 0H320M0-320V320" />
        <path d="M-24 0h48M0-24v48" strokeWidth="2" />
        {[30, 60, 120, 150].map((a) => <text key={a} x={275 * Math.cos(-a * TAU / 360)} y={275 * Math.sin(-a * TAU / 360)}>{a}°</text>)}
      </svg>
      <svg className="dr-gold" viewBox="-6 -6 390 246" focusable="false"><path d={GOLD.sq} opacity="0.55" /><path d={GOLD.d} strokeWidth="1.6" /><text x="300" y="228">φ = 1.618</text></svg>
      <svg className="dr-forms" viewBox="0 0 300 150" focusable="false">
        {["R = Σ paidᵢ ⁄ Σ dueᵢ", "Bₙ = Bₙ₋₁ + dueₙ − paidₙ", "C(t) = ∫₀ᵗ p(τ) dτ", "f(d) = e^(−(d−μ)² ⁄ 2σ²) ⁄ σ√2π", "ŷ = a + b·x"].map((t, i) => <text key={t} x="300" y={16 + i * 28} textAnchor="end">{t}</text>)}
        <path d={`M0 148${Array.from({ length: 61 }, (_, i) => `L${i * 5} ${(148 - 22 * Math.exp(-((i - 24) ** 2) / 130)).toFixed(1)}`).join("")}`} />
      </svg>
      <canvas ref={canvas} className="dr-field" />
      <div className="dr-rule"><i ref={mark} /></div>
      <span className="dr-xy" ref={xy}>X 0000  Y 0000</span>
      <span className="dr-pos">1.2921° S  36.8219° E  NAIROBI</span>
    </div>
  );
}

/** A small etched plate on the edge of a section. It repeats a real reading, never a made-up one. */
export function Hud({ children }: { children: React.ReactNode }) {
  return <span className="hud" aria-hidden>{children}</span>;
}
