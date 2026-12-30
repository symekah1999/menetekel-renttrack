"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { SYNC_EVENT } from "@/lib/cloud";
import { nairobiDate } from "@/lib/ledger";
import { hasMonthData, loadPayments, monthTotalsFull } from "@/lib/store";
import { runningTotal } from "@/lib/instruments";
import { createStemEngine, type StemEngine, type StemMetrics } from "@/lib/stemEngine";

/** Reads (never writes) the latest opened month, so the waveform follows the real records. */
function readMetrics(): StemMetrics {
  const [, m, y] = nairobiDate().split("/").map(Number);
  for (let back = 0, month = m - 1, year = y; back < 12; back++) {
    if (hasMonthData(month, year)) {
      const t = monthTotalsFull(month, year), total = runningTotal(loadPayments(year), year, month);
      return { rate: Math.max(0, Math.min(1, t.rate / 100)), lived: t.occupied / Math.max(1, t.occupied + t.vacant), daily: total.map((v, i) => v - (i ? total[i - 1] : 0)) };
    }
    if (--month < 0) { month = 11; year--; }
  }
  return { rate: 0, lived: 0, daily: [] };
}

/**
 * The living background: two canvases behind the page. The first holds what
 * never moves (axes, scales, notation) and is drawn once per size; the second
 * is the animation. The engine itself is in lib/stemEngine.ts.
 *
 * It sits behind everything, takes no clicks, is hidden from screen readers,
 * and nothing in the app reads anything from it. Remove <StemCanvasBackground />
 * from AppShell.tsx and the app works exactly the same.
 */
export default function StemCanvasBackground() {
  const host = useRef<HTMLDivElement>(null), still = useRef<HTMLCanvasElement>(null), live = useRef<HTMLCanvasElement>(null);
  const engine = useRef<StemEngine | null>(null);
  const path = usePathname();

  useEffect(() => {
    if (!host.current || !still.current || !live.current) return;
    const e = createStemEngine(host.current, still.current, live.current);
    if (!e) return;
    engine.current = e;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { try { e.setMetrics(readMetrics()); } catch { /* a background must never break the page */ } }, 500); };
    window.addEventListener(SYNC_EVENT, refresh);
    return () => { clearTimeout(timer); window.removeEventListener(SYNC_EVENT, refresh); e.destroy(); engine.current = null; };
  }, []);

  useEffect(() => {
    engine.current?.setPlace(path);
    const t = setTimeout(() => { try { engine.current?.setMetrics(readMetrics()); } catch { /* as above */ } }, 350);
    return () => clearTimeout(t);
  }, [path]);

  return (
    <div className="stem-bg" ref={host} aria-hidden>
      <canvas ref={still} /><canvas ref={live} />
    </div>
  );
}
