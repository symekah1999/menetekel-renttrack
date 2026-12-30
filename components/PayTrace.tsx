import { runningTotal } from "@/lib/instruments";
import type { Payment } from "@/lib/ledger";

/** The month's money as an oscilloscope trace: what had come in by the end of each day. */
export default function PayTrace({ payments, year, month, due }: { payments: Payment[]; year: number; month: number; due: number }) {
  const days = runningTotal(payments, year, month), top = Math.max(due, ...days, 1);
  if (!days.some((d) => d > 0)) return null;
  const W = 300, H = 90, x = (i: number) => (i / (days.length - 1)) * W, y = (v: number) => H - (Math.max(0, v) / top) * (H - 6);
  const d = days.map((v, i) => `${i ? `H${x(i).toFixed(1)}V` : `M0 `}${y(v).toFixed(1)}`).join("");
  return (
    <svg className="pay-trace" viewBox={`-2 -2 ${W + 4} ${H + 18}`} aria-hidden focusable="false">
      <path className="pt-grid" d={[0, 0.25, 0.5, 0.75, 1].map((k) => `M0 ${(H * k).toFixed(1)}H${W}`).join("") + [0, 5, 10, 15, 20, 25, 30].filter((k) => k < days.length).map((k) => `M${x(k).toFixed(1)} 0V${H}`).join("")} />
      <path className="pt-halo" d={d} pathLength={1} /><path className="pt-line" d={d} pathLength={1} />
      <text x="0" y={H + 13}>DAY 1</text><text x={W} y={H + 13} textAnchor="end">DAY {days.length}</text>
    </svg>
  );
}
