import { PROPERTY } from "@/lib/config";
import { gauss, normalFit, payDays } from "@/lib/instruments";
import type { MonthFacts } from "@/lib/reportData";

/** The day each unit last paid, as a histogram, with the normal curve that fits it. */
export default function PayCurve({ facts, year }: { facts: MonthFacts[]; year: number }) {
  const days = payDays(facts, year), fit = normalFit(days);
  if (!fit) return null;
  const W = 300, H = 92, count = Array.from({ length: 31 }, (_, i) => days.filter((d) => d === i + 1).length);
  const peak = Math.max(...count, fit.n * gauss(fit.mean, fit.mean, fit.sd));
  const x = (d: number) => ((d - 0.5) / 31) * W, y = (v: number) => H - (v / peak) * (H - 8);
  const curve = Array.from({ length: 125 }, (_, i) => 0.5 + i / 4).map((d, i) => `${i ? "L" : "M"}${x(d).toFixed(1)} ${y(fit.n * gauss(d, fit.mean, fit.sd)).toFixed(1)}`).join("");
  return (
    <figure className="pay-curve">
      <svg viewBox={`-2 -4 ${W + 4} ${H + 20}`} role="img" aria-label={`Units last paid on day ${fit.mean.toFixed(1)} on average, give or take ${fit.sd.toFixed(1)} days`}>
        {count.map((c, i) => c > 0 && <rect key={i} x={x(i + 1) - 3.6} y={y(c)} width="7.2" height={H - y(c)} rx="1" className={i + 1 <= PROPERTY.dueDay ? "pc-ok" : "pc-late"} />)}
        <path d={`${curve}L${W} ${H}H0Z`} className="pc-fill" /><path d={curve} className="pc-line" pathLength={1} />
        <path d={`M${x(PROPERTY.dueDay + 0.5)} 0V${H}`} className="pc-due" /><path d={`M${x(fit.mean)} ${y(fit.n * gauss(fit.mean, fit.mean, fit.sd))}V${H}`} className="pc-mean" />
        <path d={`M0 ${H}H${W}` + Array.from({ length: 31 }, (_, i) => `M${x(i + 1).toFixed(1)} ${H}v${(i + 1) % 5 ? 3 : 6}`).join("")} className="pc-axis" />
        {[5, 10, 15, 20, 25, 30].map((d) => <text key={d} x={x(d)} y={H + 15} textAnchor="middle">{d}</text>)}
      </svg>
      <figcaption>Units last paid on day <b>{fit.mean.toFixed(1)}</b> on average, give or take <b>{fit.sd.toFixed(1)}</b> days ({fit.n} dated).</figcaption>
    </figure>
  );
}
