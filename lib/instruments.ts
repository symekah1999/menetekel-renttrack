import type { Payment } from "./ledger";
import type { MonthFacts } from "./reportData";

/**
 * Small, honest mathematics for the instruments: every curve on screen is
 * worked out from the records. Nothing here changes a figure in the app.
 */

/** Mean and spread of a set of numbers, or null when there are too few to describe. */
export function normalFit(xs: number[]): { mean: number; sd: number; n: number } | null {
  if (xs.length < 5) return null;
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / (xs.length - 1));
  return sd > 0 ? { mean, sd, n: xs.length } : null;
}

export function gauss(x: number, mean: number, sd: number): number {
  return Math.exp(-((x - mean) ** 2) / (2 * sd * sd)) / (sd * Math.sqrt(2 * Math.PI));
}

/** The straight line that best fits the points (least squares), or null with fewer than three. */
export function trendLine(pts: { x: number; y: number }[]): { a: number; b: number } | null {
  if (pts.length < 3) return null;
  const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (sxx === 0) return null;
  const b = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx;
  return { a: my - b * mx, b };
}

function dayIn(paidOn: string, year: number, month: number): number | null {
  const m = paidOn.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m && +m[3] === year && +m[2] === month + 1 ? +m[1] : null;
}

/** The day of the month on which each occupied unit last paid, for the months given. */
export function payDays(facts: MonthFacts[], year: number): number[] {
  return facts.flatMap((f) => f.units.filter((u) => u.status !== "vacant" && u.paid > 0).map((u) => dayIn(u.lastPaid, year, f.month))).filter((d): d is number => d !== null);
}

/** Money received by the end of each day of a month. Reversals count against it, as in the ledger. */
export function runningTotal(payments: Payment[], year: number, month: number): number[] {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate(), per = new Array<number>(days).fill(0);
  for (const p of payments) {
    if (p.year !== year || p.month !== month) continue;
    const d = dayIn(p.paidOn, year, month);
    if (d !== null && d <= days) per[d - 1] += p.amount;
  }
  let t = 0;
  return per.map((v) => (t += v));
}
