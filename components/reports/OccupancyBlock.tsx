import { FLOORS } from "@/lib/config";
import type { MonthFacts } from "@/lib/reportData";

/** Occupancy as the building itself: a window is lit when somebody lives there. */
export default function OccupancyBlock({ facts, label }: { facts: MonthFacts; label: string }) {
  const total = facts.units.length, lived = facts.occupied;
  const W = 236, fh = 30, H = FLOORS.length * fh;
  let order = 0;
  return (
    <figure className="occ-fig">
      <svg viewBox={`0 0 ${W + 26} ${H + 44}`} className="occ-block" role="img"
        aria-label={`${label}: ${lived} of ${total} homes lived in. ${FLOORS.map((f) => { const u = facts.units.filter((x) => x.floor === f); return `Floor ${f}, ${u.filter((x) => x.status !== "vacant").length} of ${u.length}`; }).join("; ")}`}>
        <defs>
          <linearGradient id="ob-wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a3a86" /><stop offset="1" stopColor="#21164f" /></linearGradient>
          <linearGradient id="ob-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1c1246" /><stop offset="1" stopColor="#120a30" /></linearGradient>
          <linearGradient id="ob-lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6cf" /><stop offset="1" stopColor="#ffc04d" /></linearGradient>
          <linearGradient id="ob-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fe9ff" stopOpacity="0" /><stop offset="0.92" stopColor="#7fe9ff" stopOpacity="0.42" /><stop offset="1" stopColor="#e6fcff" stopOpacity="0.95" /></linearGradient>
          <radialGradient id="ob-ground"><stop offset="0" stopColor="#1a1040" stopOpacity="0.4" /><stop offset="1" stopColor="#1a1040" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse cx={W / 2 + 10} cy={H + 32} rx={W / 2 + 12} ry="9" fill="url(#ob-ground)" />
        <path d={`M${W} 16l18-9v${H + 8}l-18 15z`} fill="url(#ob-side)" />
        <path d={`M0 16l18-9h${W}l-18 9z`} fill="#8d72dc" />
        <rect x="0" y="16" width={W} height={H + 14} fill="url(#ob-wall)" /><rect x="0" y="16" width={W} height={H + 14} fill="url(#gl-brick-l)" /><path d={`M0 16.500h${W}`} stroke="#fff" strokeOpacity="0.55" />
        {FLOORS.map((f) => {
          const units = facts.units.filter((u) => u.floor === f), y = 16 + (FLOORS.length - 1 - f) * fh + 7;
          let x = 26;
          return (
            <g key={f}>
              <text x="13" y={y + 14} className="ob-no">{f}</text>
              {units.map((u) => {
                const w = u.unit.includes("+") ? 54 : 24, at = x; x += w + 6;
                const lit = u.status !== "vacant";
                return (
                  <g key={u.unit}>
                    <title>{`Floor ${f}, ${u.unit}: ${lit ? "lived in" : "vacant"}`}</title>
                    <rect x={at} y={y} width={w} height="19" rx="2" fill="#0f082b" stroke="#000" strokeOpacity="0.4" />
                    {lit && <rect x={at + 1} y={y + 1} width={w - 2} height="17" rx="1.500" fill="url(#ob-lit)" className="ob-lit" style={{ ["--i" as string]: order++ } as React.CSSProperties} />}
                    {!lit && <path d={`M${at + 4} ${y + 15}l11-11M${at + 11} ${y + 15}l8-8`} stroke="#8d87ab" strokeOpacity="0.55" strokeWidth="1.200" />}
                    <path d={`M${at + 1} ${y + 1}h${w * 0.34}l-${w * 0.24} 17h-${w * 0.1}z`} fill="#fff" opacity={lit ? 0.3 : 0.16} />
                    <path d={`M${at + w / 2} ${y + 1}v17`} stroke="#0f082b" strokeOpacity="0.45" />
                  </g>
                );
              })}
            </g>
          );
        })}
        {[[6, 10], [20, 7], [W - 16, 9], [W - 2, 6]].map(([x, r]) => <g key={x}><circle cx={x} cy={H + 30 - r * 0.6} r={r} fill="#2c6440" /><circle cx={x - r * 0.3} cy={H + 30 - r} r={r * 0.55} fill="#5fa874" /></g>)}
        <rect className="ob-scan" x="0" y="16" width={W} height="26" fill="url(#ob-beam)" />
      </svg>
      <figcaption><b>{lived} of {total}</b> homes lived in<span>{total - lived === 0 ? "No vacancies" : `${total - lived} vacant`}, {label}</span></figcaption>
    </figure>
  );
}
