import { FLOORS } from "@/lib/config";
import type { UnitStatus } from "@/lib/status";

/**
 * The block in miniature with one floor lit in the colour of its status.
 * Decoration only: the status is always written in words beside it.
 */
export default function UnitBadge({ floor, status, size = 52 }: { floor: number; status: UnitStatus; size?: number }) {
  const n = FLOORS.length, h = 7.4, base = 51;
  return (
    <svg className="ubadge" data-status={status} width={size} height={size} viewBox="0 0 60 60" aria-hidden focusable="false">
      <ellipse cx="30" cy="53" rx="25" ry="5.5" className="ub-shadow" />
      {FLOORS.map((_, i) => {
        const y = base - i * h, on = i === floor;
        return (
          <g key={i} className={on ? "ub-on" : ""}>
            <path d={`M8 ${y - 9}L30 ${y}V${y - h}L8 ${y - 9 - h}Z`} className="ub-left" />
            <path d={`M52 ${y - 9}L30 ${y}V${y - h}L52 ${y - 9 - h}Z`} className="ub-right" />
            {[0, 1, 2].map((k) => <path key={k} d={`M${11 + k * 6.4} ${y - 9.4 + k * 2.62}l4 1.640v-3.700l-4-1.640z`} className="ub-win" />)}
            {[0, 1].map((k) => <path key={k} d={`M${34 + k * 8.6} ${y - 3.3 - k * 3.52}l4.600-1.880v-3.700l-4.600 1.880z`} className="ub-win dim" />)}
          </g>
        );
      })}
      <path d={`M8 ${base - 9 - n * h}L30 ${base - 18 - n * h + 0}L52 ${base - 9 - n * h}L30 ${base - n * h}Z`} className="ub-roof" />
      <path d={`M8 ${base - 9 - n * h}L30 ${base - n * h}L52 ${base - 9 - n * h}`} className="ub-edge" />
    </svg>
  );
}
