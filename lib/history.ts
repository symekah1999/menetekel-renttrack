import { EffEntry, applyLedger, hasMonthData, loadMonth, loadPayments, recordYears } from "./store";
import type { Payment } from "./ledger";

export interface PastMonth { year: number; month: number; rows: EffEntry[]; payments: Payment[] }

/** Months since year 0, so months of different years can be compared. */
export const monthIndex = (year: number, month: number) => year * 12 + month;

/** Every opened month on record, oldest first, across all years. */
export function loadHistory(): PastMonth[] {
  const out: PastMonth[] = [];
  for (const year of recordYears()) {
    const all = loadPayments(year);
    for (let month = 0; month < 12; month++) {
      if (!hasMonthData(month, year)) continue;
      out.push({ year, month, rows: applyLedger(loadMonth(month, year), all, year, month), payments: all.filter((p) => p.month === month) });
    }
  }
  return out;
}
