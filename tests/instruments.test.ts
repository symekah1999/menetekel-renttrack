import { describe, expect, it } from "vitest";
import { gauss, normalFit, runningTotal, trendLine } from "../lib/instruments";
import type { Payment } from "../lib/ledger";

const pay = (amount: number, paidOn: string, month = 11): Payment => ({ id: paidOn + amount, year: 2026, month, floor: 0, unit: "Unit 1", amount, receipt: "", source: "manual", paidOn, createdAt: "" });

describe("instruments", () => {
  it("describes a spread only when there is one", () => {
    expect(normalFit([1, 2, 3])).toBeNull();
    expect(normalFit([4, 4, 4, 4, 4])).toBeNull();
    const f = normalFit([2, 4, 4, 4, 5, 5, 7, 9])!;
    expect(f.mean).toBe(5); expect(f.sd).toBeCloseTo(2.138, 3); expect(f.n).toBe(8);
  });
  it("draws a curve that peaks at the mean and holds an area of one", () => {
    let area = 0;
    for (let x = -40; x <= 60; x += 0.1) area += gauss(x, 10, 4) * 0.1;
    expect(area).toBeCloseTo(1, 4);
    expect(gauss(10, 10, 4)).toBeGreaterThan(gauss(11, 10, 4));
  });
  it("fits a straight line", () => {
    const t = trendLine([{ x: 0, y: 1 }, { x: 1, y: 3 }, { x: 2, y: 5 }])!;
    expect(t.a).toBeCloseTo(1); expect(t.b).toBeCloseTo(2);
    expect(trendLine([{ x: 0, y: 1 }, { x: 1, y: 3 }])).toBeNull();
  });
  it("adds money up by day, less reversals, for its own month only", () => {
    const r = runningTotal([pay(5000, "02/12/2026"), pay(-5000, "04/12/2026"), pay(700, "04/12/2026"), pay(99, "03/11/2026", 10), pay(50, "30/11/2026")], 2026, 11);
    expect(r).toHaveLength(31);
    expect([r[0], r[1], r[2], r[3], r[30]]).toEqual([0, 5000, 5000, 700, 700]);
  });
});
