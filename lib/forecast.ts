import type { PastMonth } from "./history";
import { monthIndex } from "./history";
import { reversedIds } from "./ledger";
import { dayIn } from "./reportData";
import { EffEntry, monthDue } from "./store";

/**
 * How much rent to expect, and who is likely to be late.
 *
 * It is deliberately simple: each tenant is judged on their own last six
 * months, pulled towards the building's average when there is little to go on
 * (as if everyone also had two average months behind them). Only payments with
 * a date count, and nothing is shown until there are three such months.
 */
export const MIN_MONTHS = 3;
const LOOKBACK = 6;
const PRIOR = 2; // "average" months added to every tenant's own record

export interface UnitOutlook {
  floor: number;
  unit: string;
  tenant: string;
  due: number;
  /** Chance of the unit being fully paid by the due day, 0-1. */
  onTime: number;
  onTimeMonths: number;
  seenMonths: number;
}

export interface Forecast {
  ready: boolean;
  monthsUsed: number;
  due: number;
  byDue: { expected: number; low: number; high: number };
  byEnd: { expected: number; low: number; high: number };
  units: UnitOutlook[]; // most likely to be late first
}

interface Sample { idx: number; key: string; tenant: string; byDue: number; byEnd: number; onTime: boolean }

const who = (s: string) => s.trim().toLowerCase();
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const variance = (xs: number[]) => { const m = mean(xs); return xs.length > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1) : 0; };

/** How each occupied unit paid in one finished month. Units with undated money are left out. */
function samples(h: PastMonth, dueDay: number): Sample[] {
  const reversed = reversedIds(h.payments);
  const live = h.payments.filter((p) => p.source !== "reversal" && !reversed.has(p.id));
  const lastDay = new Date(Date.UTC(h.year, h.month + 1, 0)).getUTCDate();
  const out: Sample[] = [];
  for (const e of h.rows) {
    const due = monthDue(e);
    if (e.vacant || due <= 0 || e.manualPaid > 0) continue;
    const pays = live.filter((p) => p.floor === e.floor && p.unit === e.unit).map((p) => ({ a: p.amount, d: dayIn(p, h.year, h.month) }));
    if (pays.some((p) => p.d === null)) continue;
    const upTo = (day: number) => pays.filter((p) => p.d! <= day).reduce((s, p) => s + p.a, 0);
    const a = upTo(dueDay), b = upTo(lastDay);
    out.push({
      idx: monthIndex(h.year, h.month), key: `${e.floor}|${e.unit}`, tenant: who(e.tenant),
      byDue: Math.min(1, a / due), byEnd: Math.min(1, b / due), onTime: a >= due,
    });
  }
  return out;
}

export function forecastMonth(history: PastMonth[], rows: EffEntry[], year: number, month: number, dueDay: number): Forecast {
  const target = monthIndex(year, month);
  // A month in which nobody has a dated payment tells us nothing about timing.
  const months = history
    .filter((h) => monthIndex(h.year, h.month) < target)
    .map((h) => samples(h, dueDay))
    .filter((s) => s.some((x) => x.byEnd > 0))
    .slice(-LOOKBACK);
  const all = months.flat();
  const avg = { byDue: mean(all.map((s) => s.byDue)), byEnd: mean(all.map((s) => s.byEnd)), onTime: mean(all.map((s) => (s.onTime ? 1 : 0))) };
  // Tenants vary one by one, and whole months vary together (a hard January, say).
  const spread = (k: "byDue" | "byEnd") => ({
    unit: variance(all.map((s) => s[k])),
    month: variance(months.map((m) => mean(m.map((s) => s[k])))),
  });
  const vDue = spread("byDue"), vEnd = spread("byEnd");

  let due = 0, eDue = 0, eEnd = 0, sq = 0;
  const units: UnitOutlook[] = [];
  for (const e of rows) {
    const d = monthDue(e);
    if (e.vacant || d <= 0) continue;
    const mine = all.filter((s) => s.key === `${e.floor}|${e.unit}` && s.tenant === who(e.tenant));
    const blend = (k: "byDue" | "byEnd") => (mine.reduce((s, x) => s + x[k], 0) + PRIOR * avg[k]) / (mine.length + PRIOR);
    const good = mine.filter((s) => s.onTime).length;
    due += d; sq += d * d;
    eDue += d * blend("byDue");
    eEnd += d * blend("byEnd");
    units.push({ floor: e.floor, unit: e.unit, tenant: e.tenant, due: d, onTime: (good + PRIOR * avg.onTime) / (mine.length + PRIOR), onTimeMonths: good, seenMonths: mine.length });
  }
  // 1.28 standard deviations either side: about 8 months in 10 should land inside.
  const range = (x: number, v: { unit: number; month: number }) => {
    const sd = Math.sqrt(sq * v.unit + due * due * v.month);
    return { expected: Math.round(x), low: Math.max(0, Math.round(x - 1.28 * sd)), high: Math.min(due, Math.round(x + 1.28 * sd)) };
  };
  return {
    ready: months.length >= MIN_MONTHS && units.length > 0,
    monthsUsed: months.length, due,
    byDue: range(eDue, vDue), byEnd: range(eEnd, vEnd),
    units: units.sort((a, b) => a.onTime - b.onTime || b.due - a.due),
  };
}

/** What the forecast would have said about the last finished month, next to what happened. */
export function backtest(history: PastMonth[], year: number, month: number, dueDay: number) {
  const past = history.filter((h) => monthIndex(h.year, h.month) < monthIndex(year, month));
  const last = past[past.length - 1];
  if (!last) return null;
  const f = forecastMonth(past, last.rows, last.year, last.month, dueDay);
  if (!f.ready) return null;
  const seen = samples(last, dueDay);
  if (seen.length < f.units.length) return null; // some money has no date, so there is no fair answer
  const dues = new Map(last.rows.map((e) => [`${e.floor}|${e.unit}`, monthDue(e)]));
  const actual = Math.round(seen.reduce((s, x) => s + x.byDue * (dues.get(x.key) ?? 0), 0));
  return { year: last.year, month: last.month, predicted: f.byDue.expected, low: f.byDue.low, high: f.byDue.high, actual, inside: actual >= f.byDue.low && actual <= f.byDue.high };
}
