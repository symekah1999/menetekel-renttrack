import type { PastMonth } from "./history";
import { monthIndex } from "./history";
import { MONTHS } from "./config";
import { reversedIds } from "./ledger";
import { parseDmy } from "./reportData";
import { monthDue } from "./store";

export interface Oddity { id: string; kind: "water" | "payment" | "receipt" | "rent"; title: string; detail: string; href: string }

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString()}`;

/**
 * Figures in one month that look unusual next to the unit's own past. None of
 * them is proof of anything: each is a reason to look, worded that way.
 */
export function findOddities(history: PastMonth[], year: number, month: number, now: Date = new Date()): Oddity[] {
  const here = history.find((h) => h.year === year && h.month === month);
  if (!here) return [];
  const before = history.filter((h) => monthIndex(h.year, h.month) < monthIndex(year, month));
  const out: Oddity[] = [];
  const href = (f: number, u: string) => `/collect?month=${month}&floor=${f}&unit=${encodeURIComponent(u)}`;

  for (const e of here.rows) {
    if (e.vacant) continue;
    const id = `${e.floor}|${e.unit}`, name = `Floor ${e.floor}, ${e.unit}`;
    const past = before.map((h) => h.rows.find((r) => r.floor === e.floor && r.unit === e.unit)).filter((r) => r && !r.vacant).map((r) => r!);

    const waters = past.slice(-6).map((r) => r.water).filter((w) => w > 0);
    if (waters.length >= 3) {
      const usual = median(waters);
      if (e.water >= usual * 2 && e.water - usual >= 300) {
        out.push({ id: `w-${id}`, kind: "water", title: `Water has jumped: ${name}`, detail: `${ksh(e.water)} against a usual ${ksh(usual)}. It could be a leak, a misread meter or a typing slip.`, href: href(e.floor, e.unit) });
      } else if (e.water === 0 && here.rows.some((r) => r.water > 0)) {
        out.push({ id: `w0-${id}`, kind: "water", title: `No water charge yet: ${name}`, detail: `Other units have one this month, and this unit usually pays about ${ksh(usual)}.`, href: href(e.floor, e.unit) });
      }
    }
    const last = past[past.length - 1];
    if (last && last.tenant.trim() && last.tenant === e.tenant && last.rent > 0 && Math.abs(e.rent - last.rent) / last.rent > 0.25) {
      out.push({ id: `r-${id}`, kind: "rent", title: `A big rent change: ${name}`, detail: `${ksh(last.rent)} last month, ${ksh(e.rent)} now, for the same tenant.`, href: href(e.floor, e.unit) });
    }
    const due = monthDue(e);
    if (due > 0 && e.paid > due * 1.5) {
      out.push({ id: `o-${id}`, kind: "payment", title: `Paid far more than was due: ${name}`, detail: `${ksh(e.paid)} received for ${ksh(due)} due. Check for an extra zero, or a payment meant for another month.`, href: href(e.floor, e.unit) });
    }
  }

  // A receipt number may only ever be used once, in any month or year.
  const owner = new Map<string, string>();
  const eat = new Date(now.getTime() + 3 * 3600_000);
  const today = Date.UTC(eat.getUTCFullYear(), eat.getUTCMonth(), eat.getUTCDate());
  for (const h of history) {
    const reversed = reversedIds(h.payments);
    for (const p of h.payments) {
      if (p.source === "reversal" || reversed.has(p.id)) continue;
      const where = `Floor ${p.floor}, ${p.unit}, ${MONTHS[p.month]} ${p.year}`;
      const r = p.receipt.trim().toUpperCase();
      const first = r ? owner.get(r) : undefined;
      if (r && !first) owner.set(r, where);
      if (h !== here) continue;
      if (first) out.push({ id: `rc-${p.id}`, kind: "receipt", title: `Receipt ${r} is used twice`, detail: `First for ${first}, and again for ${where}. One of them is probably a mistake.`, href: href(p.floor, p.unit) });
      const d = parseDmy(p.paidOn);
      if (d && Date.UTC(d.y, d.m, d.d) > today) {
        out.push({ id: `f-${p.id}`, kind: "payment", title: `A payment dated in the future: Floor ${p.floor}, ${p.unit}`, detail: `${ksh(p.amount)} is dated ${p.paidOn}.`, href: href(p.floor, p.unit) });
      }
    }
  }
  return out;
}
