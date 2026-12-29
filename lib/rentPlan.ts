/**
 * Rent changes planned for a month that has not been opened yet. They sit in
 * the shared settings and are applied when that month (or a later one) is
 * opened. This file is pure so the store can use it without a loop of imports.
 */
export interface RentPlan { id: string; year: number; month: number; rents: Record<string, number> }

const at = (y: number, m: number) => y * 12 + m;

/** New rents for the month being opened: every plan due since the last opened month, oldest first. */
export function plannedRentsFor(plans: RentPlan[], year: number, month: number, lastOpened: { year: number; month: number } | null): Record<string, number> {
  const from = lastOpened ? at(lastOpened.year, lastOpened.month) : -Infinity;
  const out: Record<string, number> = {};
  for (const p of [...plans].sort((a, b) => at(a.year, a.month) - at(b.year, b.month))) {
    const i = at(p.year, p.month);
    if (i > from && i <= at(year, month)) Object.assign(out, p.rents);
  }
  return out;
}

export function readPlans(): RentPlan[] {
  try {
    const list = JSON.parse(localStorage.getItem("menetekel:t:settings") ?? "[]") as { id: string; value: unknown }[];
    const v = list.find((x) => x.id === "rentPlans")?.value;
    return Array.isArray(v) ? (v as RentPlan[]) : [];
  } catch { return []; }
}

/** Raise a rent by a percentage or an amount, rounded to the nearest 50 or 100. */
export function raised(rent: number, by: { kind: "pct" | "ksh"; value: number }, round: number): number {
  const next = by.kind === "pct" ? rent * (1 + by.value / 100) : rent + by.value;
  return Math.max(0, round > 1 ? Math.round(next / round) * round : Math.round(next));
}
