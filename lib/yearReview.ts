import type { Expense } from "./expenses";
import { reversedIds } from "./ledger";
import type { MonthFacts } from "./reportData";
import { dayIn } from "./reportData";
import type { PastMonth } from "./history";
import { monthDue } from "./store";

export interface YearReview {
  months: number;
  charged: number;
  collected: number;
  rate: number;
  payments: number;
  best: { month: number; rate: number } | null;
  spent: number;
  net: number;
  star: { names: string[]; count: number; months: number } | null;
  stillOwed: number;
  unitsOwing: number;
}

/** The story of a year, from the same figures the reports use. Pure. */
export function computeYearReview(facts: MonthFacts[], history: PastMonth[], expenses: Expense[], year: number, dueDay: number, stillOwed: number, unitsOwing: number): YearReview {
  const opened = facts.filter((f) => f.opened);
  const charged = opened.reduce((s, f) => s + f.charged, 0);
  const collected = opened.reduce((s, f) => s + f.collected, 0);
  const mine = history.filter((h) => h.year === year);

  // On time every month: the full amount, dated on or before the due day, for at least three months.
  const record = new Map<string, { name: string; good: number; seen: number; judged: boolean }>();
  let payments = 0;
  for (const h of mine) {
    const reversed = reversedIds(h.payments);
    const live = h.payments.filter((p) => p.source !== "reversal" && !reversed.has(p.id));
    payments += live.length;
    for (const e of h.rows) {
      const due = monthDue(e);
      if (e.vacant || !e.tenant.trim() || due <= 0) continue;
      const k = `${e.floor}|${e.unit}|${e.tenant.trim().toLowerCase()}`;
      const r = record.get(k) ?? { name: e.tenant.trim(), good: 0, seen: 0, judged: true };
      if (e.manualPaid > 0) r.judged = false; // money without a date: no fair verdict
      const early = live.filter((p) => p.floor === e.floor && p.unit === e.unit && (dayIn(p, year, h.month) ?? 99) <= dueDay).reduce((s, p) => s + p.amount, 0);
      r.seen++;
      if (early >= due) r.good++;
      record.set(k, r);
    }
  }
  const stars = [...record.values()].filter((r) => r.judged && r.seen >= 3 && r.good === r.seen).sort((a, b) => b.seen - a.seen || a.name.localeCompare(b.name));
  const names = [...new Set(stars.map((s) => s.name))]; // someone may rent two units
  const ranked = [...opened].filter((f) => f.charged > 0).sort((a, b) => b.rate - a.rate || b.collected - a.collected);
  const spent = expenses.filter((e) => e.year === year).reduce((s, e) => s + e.amount, 0);
  return {
    months: opened.length, charged, collected, payments,
    rate: charged > 0 ? Math.round((collected / charged) * 100) : 0,
    best: ranked[0] ? { month: ranked[0].month, rate: ranked[0].rate } : null,
    spent, net: collected - spent,
    star: names.length ? { names, count: names.length, months: stars[0].seen } : null,
    stillOwed: Math.max(0, stillOwed), unitsOwing,
  };
}
