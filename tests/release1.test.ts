import { beforeEach, describe, expect, it } from "vitest";
import { installBrowserStub } from "./helpers";
import { EffEntry, blankMonth, stepMonth } from "@/lib/store";
import { FLOORS, unitsForFloor } from "@/lib/config";
import type { Payment } from "@/lib/ledger";
import type { PastMonth } from "@/lib/history";
import { backtest, forecastMonth } from "@/lib/forecast";
import { findOddities } from "@/lib/anomalies";
import { simulateYear, vacanciesToCancel } from "@/lib/simulate";
import { reminderText, waNumber, waUrl } from "@/lib/reminders";
import { computeYearReview } from "@/lib/yearReview";
import { monthFacts } from "@/lib/reportData";
import { newArrivals } from "@/lib/live";
import { sameTenantBalance } from "@/lib/cumulative";
import { unitState } from "@/lib/status";
import { isBeforeDue } from "@/lib/due";
import { towerWindows } from "@/lib/towerWindows";
import { buildTenancyAgreement } from "@/lib/agreementPdf";
import { agreementFields } from "@/lib/agreement";
import { EMPTY_TENANT } from "@/lib/tenants";

const ls = installBrowserStub();
beforeEach(() => ls.clear());

let n = 0;
type Edit = Partial<EffEntry> & { day?: number | null };
/** A month where each unit pays in full on `day` (null = not at all), unless `edit` says otherwise. */
function past(year: number, month: number, edit: (f: number, u: string) => Edit = () => ({})): PastMonth {
  const rows: EffEntry[] = [], payments: Payment[] = [];
  for (const f of FLOORS) for (const u of unitsForFloor(f)) {
    const { day = 3, ...e } = edit(f, u.label);
    const base: EffEntry = { floor: f, unit: u.label, rent: u.rent, merged: !!u.merged, tenant: `T ${f} ${u.label}`, phone: "", water: 300, paid: 0, manualPaid: 0, ledgerPaid: 0, date: "", receipt: "", vacant: false, ...e };
    if (day !== null && !base.vacant && e.paid === undefined) {
      base.paid = base.ledgerPaid = base.rent + base.water;
      payments.push({ id: `p${n++}`, year, month, floor: f, unit: u.label, amount: base.paid, receipt: `R${n}`, source: "stk", paidOn: `${String(day).padStart(2, "0")}/${String(month + 1).padStart(2, "0")}/${year}`, createdAt: "" });
    }
    rows.push(base);
  }
  return { year, month, rows, payments };
}
const is = (f: number, u: string, F: number, U: string) => f === F && u === U;

describe("forecast", () => {
  const lateOne = (f: number, u: string): Edit => (is(f, u, 2, "Unit 3") ? { day: 20 } : {});
  const hist = [8, 9, 10, 11].map((m) => past(2026, m, lateOne));
  const jan = past(2027, 0, () => ({ day: null })).rows;

  it("waits for three dated months", () => {
    expect(forecastMonth(hist.slice(0, 2), jan, 2027, 0, 5).ready).toBe(false);
    expect(forecastMonth(hist.slice(0, 3), jan, 2027, 0, 5).ready).toBe(true);
  });
  it("puts the habitual late payer first and keeps totals within what is due", () => {
    const f = forecastMonth(hist, jan, 2027, 0, 5);
    expect(f.units[0]).toMatchObject({ floor: 2, unit: "Unit 3", onTimeMonths: 0, seenMonths: 4 });
    expect(f.units[0].onTime).toBeLessThan(0.5);
    expect(f.units[1].onTime).toBeGreaterThan(0.9);
    expect(f.byDue.expected).toBeLessThan(f.byEnd.expected);
    for (const r of [f.byDue, f.byEnd]) { expect(r.low).toBeLessThanOrEqual(r.expected); expect(r.high).toBeGreaterThanOrEqual(r.expected); expect(r.high).toBeLessThanOrEqual(f.due); }
  });
  it("does not hold a past tenant's habits against a new one", () => {
    const rows = jan.map((r) => (is(r.floor, r.unit, 2, "Unit 3") ? { ...r, tenant: "Someone New" } : r));
    const u = forecastMonth(hist, rows, 2027, 0, 5).units.find((x) => is(x.floor, x.unit, 2, "Unit 3"))!;
    expect(u.seenMonths).toBe(0);
    expect(u.onTime).toBeGreaterThan(0.9);
  });
  it("ignores months whose money has no dates, and never looks at the month it predicts", () => {
    const undated = [5, 6, 7].map((m) => past(2026, m, () => ({ day: null, paid: 5000, manualPaid: 5000 })));
    expect(forecastMonth(undated, jan, 2027, 0, 5).monthsUsed).toBe(0);
    expect(forecastMonth([...hist, past(2027, 0)], jan, 2027, 0, 5)).toEqual(forecastMonth(hist, jan, 2027, 0, 5));
  });
  it("is honest about how it would have done last month", () => {
    const t = backtest(hist, 2027, 0, 5)!;
    expect(t).toMatchObject({ year: 2026, month: 11, inside: true });
    expect(Math.abs(t.predicted - t.actual)).toBeLessThan(2000);
    const shock = backtest([...hist.slice(0, 3), past(2026, 11, () => ({ day: 25 }))], 2027, 0, 5)!;
    expect(shock.actual).toBe(0);
    expect(shock.inside).toBe(false);
  });
});

describe("odd figures", () => {
  const base = [8, 9, 10].map((m) => past(2026, m));
  it("finds nothing in an ordinary month", () => {
    expect(findOddities([...base, past(2026, 11)], 2026, 11, new Date("2026-12-29"))).toEqual([]);
  });
  it("spots a water jump, a missing water charge, an extra zero, a rent jump, and a future date", () => {
    const dec = past(2026, 11, (f, u) =>
      is(f, u, 1, "Unit 1") ? { water: 1200 } : is(f, u, 1, "Unit 2") ? { water: 0 } : is(f, u, 1, "Unit 3") ? { paid: 51000 } : is(f, u, 1, "Unit 4") ? { rent: 9000 } : is(f, u, 1, "Unit 5") ? { day: 31 } : {});
    const ids = findOddities([...base, dec], 2026, 11, new Date("2026-12-29T08:00:00Z")).map((o) => o.id.replace(/^f-.*/, "f"));
    expect(ids).toEqual(["w-1|Unit 1", "w0-1|Unit 2", "o-1|Unit 3", "r-1|Unit 4", "f"]);
  });
  it("catches one receipt used in two months, but not a reversed one", () => {
    const dec = past(2026, 11);
    dec.payments[0].receipt = base[0].payments[4].receipt.toLowerCase();
    expect(findOddities([...base, dec], 2026, 11, new Date("2026-12-29"))).toHaveLength(1);
    dec.payments.push({ ...dec.payments[0], id: "rev", source: "reversal", amount: -1, receipt: "", reverses: dec.payments[0].id });
    expect(findOddities([...base, dec], 2026, 11, new Date("2026-12-29"))).toHaveLength(0);
  });
});

describe("what-if", () => {
  const base = { rents: Array(10).fill(10_000), rentPct: 0, vacant: 0, collectPct: 100, expenses: 5000, taxPct: 7.5 };
  it("adds up a year", () => {
    expect(simulateYear(base)).toEqual({ charged: 1_200_000, received: 1_200_000, tax: 90_000, expenses: 60_000, net: 1_050_000, taxNote: null });
    expect(simulateYear({ ...base, rentPct: 10, vacant: 1, collectPct: 90 }).received).toBe(1_069_200);
  });
  it("leaves tax out when the income is outside the monthly rental tax range", () => {
    expect(simulateYear({ ...base, rents: [10_000] })).toMatchObject({ tax: 0, taxNote: "below" });
  });
  it("finds how many empty units would cancel a rise", () => {
    const k = vacanciesToCancel({ ...base, rentPct: 25 })!;
    expect(k).toBeCloseTo(2);
    expect(simulateYear({ ...base, rentPct: 25, vacant: 2 }).received).toBe(simulateYear(base).received);
    expect(vacanciesToCancel(base)).toBeNull();
  });
});

describe("reminders", () => {
  const e = { ...blankMonth(0, 2026)[0], tenant: "Jane Wanjiru", phone: "0712 345 678" };
  it("only accepts numbers WhatsApp can reach", () => {
    expect(["0712 345 678", "+254712345678", "712345678", "12345", ""].map(waNumber)).toEqual(["254712345678", "254712345678", "254712345678", "", ""]);
  });
  it("changes tone, and never sounds late before the due day", () => {
    const early = reminderText(e, 6500, 0, 0, 2027, "firm", true);
    expect(early).toContain("due by the 5th");
    expect(early).not.toContain("was due");
    const firm = reminderText(e, 6500, 1500, 0, 2027, "firm", false);
    expect(firm).toContain("KSh 1,500 from earlier months, making KSh 8,000 in all");
    expect(waUrl(e.phone, "a & b")).toBe("https://wa.me/254712345678?text=a%20%26%20b");
  });
});

describe("before the due day", () => {
  it("calls an unpaid unit due, then owing from the 6th", () => {
    const row = { ...past(2027, 0, () => ({ day: null })).rows[0] };
    expect(isBeforeDue(2027, 0, 5, new Date("2027-01-05T20:00:00Z"))).toBe(true);
    expect(isBeforeDue(2027, 0, 5, new Date("2027-01-05T21:30:00Z"))).toBe(false); // the 6th in Nairobi
    expect(unitState(row, true, true).status).toBe("due");
    expect(unitState(row, true).status).toBe("owe");
    expect(towerWindows([row], true, true)[0]).toMatchObject({ no: "1", status: "due", note: "6.8k" });
  });
});

describe("moving between months", () => {
  it("crosses 1 January only when the year before has records, and never into the future year", () => {
    const now = new Date("2027-01-10T00:00:00Z");
    expect(stepMonth(2027, 0, -1, now)).toBeNull();
    ls.setItem("menetekel:2026:11", JSON.stringify(blankMonth(11, 2026)));
    expect(stepMonth(2027, 0, -1, now)).toEqual({ year: 2026, month: 11 });
    expect(stepMonth(2026, 11, 1, now)).toEqual({ year: 2027, month: 0 });
    expect(stepMonth(2027, 11, 1, now)).toBeNull();
    expect(stepMonth(2027, 5, 1, now)).toEqual({ year: 2027, month: 6 });
  });
});

describe("statements across years", () => {
  const save = (y: number, m: number, tenant: string, paid: number) =>
    ls.setItem(`menetekel:${y}:${m}`, JSON.stringify(blankMonth(m, y).map((r) => ({ ...r, tenant, paid }))));
  it("brings forward only the same person's balance", () => {
    save(2026, 9, "Old Tenant", 0); save(2026, 10, "Jane", 6000); save(2026, 11, "Jane", 6400);
    expect(sameTenantBalance(2027, 0, "Unit 1", " jane ")).toBe(600);
    expect(sameTenantBalance(2027, 0, "Unit 1", "New Person")).toBe(0);
  });
});

describe("year in review", () => {
  it("honours only tenants who were on time every month", () => {
    const h = [9, 10, 11].map((m) => past(2026, m, (f, u) => (f > 0 ? { vacant: true } : u === "Unit 2" ? { day: m === 10 ? 9 : 2 } : {})));
    const facts = Array.from({ length: 12 }, (_, m) => { const x = h.find((k) => k.month === m); return monthFacts(x?.rows ?? null, x?.payments ?? [], 2026, m, 5); });
    const r = computeYearReview(facts, h, [], 2026, 5, 0, 0);
    expect(r).toMatchObject({ months: 3, rate: 100, payments: 18, net: r.collected });
    expect(r.star?.count).toBe(5);
    expect(r.star?.names).not.toContain("T 0 Unit 2");
  });
});

describe("live payments", () => {
  it("announces new money, not reversals or money already seen", () => {
    const p = past(2026, 11).payments;
    const rev = { ...p[2], id: "x", source: "reversal" as const, amount: -5 };
    expect(newArrivals(new Set([p[0].id]), [p[0], p[1], rev]).map((x) => x.id)).toEqual([p[1].id]);
  });
});

describe("signed agreement", () => {
  const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  it("adds the signature and date, and leaves the unsigned form as it was", () => {
    const f = agreementFields(1, "Unit 1", { ...EMPTY_TENANT, tenant: "Jane" });
    const pages = (d: unknown) => (d as { internal: { pages: string[][] } }).internal.pages.flat().join(" ");
    const signed = pages(buildTenancyAgreement(f, { tenant: png, date: "29/12/2026" }));
    expect(signed).toContain("29/12/2026");
    expect(signed).toMatch(/\/I\d+ Do/);
    expect(pages(buildTenancyAgreement(f))).not.toContain("29/12/2026");
  });
});
