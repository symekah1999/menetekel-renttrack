import { beforeEach, describe, expect, it, vi } from "vitest";
import { installBrowserStub } from "./helpers";
import { blankMonth, exportBackup, importBackup, applyLedger } from "@/lib/store";
import { mayOpen, asRole } from "@/lib/roles";
import { readingProblem, readingsFor, usualUse, waterCharge, Reading } from "@/lib/water";
import { plannedRentsFor, raised } from "@/lib/rentPlan";
import { settle } from "@/lib/moveout";
import { sortRepairs, Repair } from "@/lib/repairs";
import { AuditRow, describeChange, joinEdits } from "@/lib/audit";
import { buildFacts, factsAsText } from "@/lib/facts";
import { answerLocally } from "@/lib/askLocal";
import { parseMeter } from "@/lib/server/meter";
import { fromCron } from "@/lib/server/cron";
import { makeBackup } from "@/lib/server/backup";
import { buildMoveOut, buildRentLetters } from "@/lib/letters";
import { owedByTenant } from "@/lib/cumulative";

const ls = installBrowserStub();
beforeEach(() => ls.clear());
const text = (d: unknown) => (d as { internal: { pages: string[][] } }).internal.pages.flat().join(" ");

describe("roles", () => {
  it("keeps caretakers to their own pages", () => {
    for (const p of ["/dashboard", "/collect", "/water", "/repairs", "/settings"]) expect(mayOpen("caretaker", p)).toBe(true);
    for (const p of ["/tenants", "/reports", "/cumulative", "/activity", "/outlook", "/ask"]) expect(mayOpen("caretaker", p)).toBe(false);
    expect(mayOpen("member", "/reports")).toBe(true);
    expect(asRole("anything")).toBe("member");
  });
});

describe("water", () => {
  const r = (month: number, prev: number, now: number, at = "a", o = {}): Reading => ({ id: `${month}${at}`, year: 2027, month, floor: 1, unit: "Unit 1", prev, now, charge: 0, createdAt: `2027-0${month + 1}-01T0${at === "a" ? 1 : 2}:00:00Z`, ...o });
  it("charges for what was used", () => {
    expect(waterCharge(120, 128.5, { perUnit: 150, fixed: 100 })).toBe(1375);
    expect(waterCharge(120, 100, { perUnit: 150, fixed: 0 })).toBe(0);
  });
  it("uses the corrected reading, and carries on from last month's even across a year", () => {
    const all = [r(0, 10, 20), r(0, 10, 25, "b"), r(11, 0, 10, "a", { year: 2026, createdAt: "2026-12-01T00:00:00Z" })];
    expect(readingsFor(all, 1, "Unit 1", 2027, 0).here?.now).toBe(25);
    expect(readingsFor(all, 1, "Unit 1", 2027, 0).before?.now).toBe(10);
    expect(readingsFor(all, 1, "Unit 1", 2027, 1).before?.now).toBe(25);
    expect(readingsFor(all, 1, "Unit 2", 2027, 1)).toEqual({ here: null, before: null });
  });
  it("questions a reading that went down or leapt up", () => {
    expect(readingProblem(20, 10, null)).toMatch(/lower/);
    expect(readingProblem(20, 80, 8)).toMatch(/three times/);
    expect(readingProblem(20, 28, 8)).toBeNull();
    expect(usualUse([r(0, 0, 8), r(1, 8, 18)], 1, "Unit 1", 2027, 2)).toBe(9);
  });
  it("accepts only a plain number from the photo reader", () => {
    expect(parseMeter('{"reading": "00128", "sure": true}')).toEqual({ reading: 128, sure: true });
    expect(parseMeter('Sure! {"reading": "128", "sure": "yes"}')).toEqual({ reading: 128, sure: false });
    for (const bad of ['{"reading": null, "sure": true}', "hello", '{"reading": "12 or 13", "sure": true}', '{"reading": "-5"}']) expect(parseMeter(bad).reading).toBeNull();
  });
});

describe("planned rents", () => {
  const plan = { id: "p", year: 2027, month: 2, rents: { "1|Unit 1": 7000 } };
  it("applies when its month is opened, or the next one after it, and only once", () => {
    expect(plannedRentsFor([plan], 2027, 1, { year: 2027, month: 0 })).toEqual({});
    expect(plannedRentsFor([plan], 2027, 2, { year: 2027, month: 1 })).toEqual({ "1|Unit 1": 7000 });
    expect(plannedRentsFor([plan], 2027, 4, { year: 2027, month: 0 })).toEqual({ "1|Unit 1": 7000 });
    expect(plannedRentsFor([plan], 2027, 3, { year: 2027, month: 2 })).toEqual({}); // so a later hand edit stands
  });
  it("reaches the month the app opens, and nothing else about the unit changes", () => {
    ls.setItem("menetekel:t:settings", JSON.stringify([{ id: "rentPlans", value: [plan] }]));
    ls.setItem("menetekel:2027:1", JSON.stringify(blankMonth(1, 2027).map((r) => ({ ...r, tenant: "Jane" }))));
    const m = blankMonth(2, 2027);
    expect(m.find((r) => r.floor === 1 && r.unit === "Unit 1")).toMatchObject({ rent: 7000, tenant: "Jane" });
    expect(m.find((r) => r.floor === 1 && r.unit === "Unit 2")!.rent).toBe(4800);
    expect(blankMonth(1, 2027).find((r) => r.floor === 1 && r.unit === "Unit 1")!.rent).toBe(6500);
  });
  it("rounds sensibly", () => {
    expect(raised(4800, { kind: "pct", value: 5 }, 100)).toBe(5000);
    expect(raised(4800, { kind: "pct", value: 5 }, 1)).toBe(5040);
    expect(raised(4800, { kind: "ksh", value: 230 }, 50)).toBe(5050);
  });
  it("writes one notice for each tenant", () => {
    const d = buildRentLetters([{ floor: 1, unit: "Unit 1", tenant: "Jane", from: 6500, to: 7000 }, { floor: 1, unit: "Unit 2", tenant: "Ali", from: 4800, to: 5000 }], 2027, 2, "01/01/2027");
    expect(d.getNumberOfPages()).toBe(2);
    expect(text(d)).toContain("March 2027");
  });
});

describe("move-out", () => {
  it("settles the deposit either way", () => {
    expect(settle(6500, 2000, [{ what: "Paint", amount: 1500 }])).toEqual({ taken: 1500, toTenant: 3000, toLandlord: 0 });
    expect(settle(6500, 9000, [])).toEqual({ taken: 0, toTenant: 0, toLandlord: 2500 });
    expect(settle(6500, -500, [])).toEqual({ taken: 0, toTenant: 7000, toLandlord: 0 }); // had paid ahead
  });
  it("counts only this tenant's own months, across years", () => {
    const put = (y: number, m: number, tenant: string, paid: number) => ls.setItem(`menetekel:${y}:${m}`, JSON.stringify(blankMonth(m, y).map((r) => ({ ...r, tenant, paid }))));
    put(2026, 10, "Old", 0); put(2026, 11, "Jane", 6000); put(2027, 0, "Jane", 6400);
    expect(owedByTenant(2027, 0, 0, "Unit 1", "Jane")).toBe(600);
    put(2027, 1, "New", 0);
    expect(owedByTenant(2027, 1, 0, "Unit 1", "New")).toBe(6500);
  });
  it("prints a statement", () => {
    const t = text(buildMoveOut({ id: "1", floor: 1, unit: "Unit 1", tenant: "Jane", createdAt: "", data: { leftOn: "31/01/2027", deposit: 6500, owed: 2000, deductions: [{ what: "Paint", amount: 1500 }], toTenant: 3000, toLandlord: 0, note: "" } }));
    expect(t).toContain("Paint"); expect(t).toContain("3,000"); expect(t).toContain("Refund payable");
  });
});

describe("repairs", () => {
  it("puts urgent, then longest waiting, first and finished last", () => {
    const r = (id: string, o: Partial<Repair>): Repair => ({ id, floor: 1, unit: "Unit 1", title: "", detail: "", urgent: false, status: "open", cost: null, expenseId: null, source: "app", reportedAt: "2027-01-05", doneAt: null, updatedAt: "", ...o });
    expect(sortRepairs([r("new", {}), r("done", { status: "done", doneAt: "2027-01-06" }), r("old", { reportedAt: "2027-01-01" }), r("urgent", { urgent: true })]).map((x) => x.id)).toEqual(["urgent", "old", "new", "done"]);
  });
});

describe("change history", () => {
  const a = (id: number, min: number, o: Partial<AuditRow>): AuditRow => ({ id, at: new Date(Date.UTC(2027, 0, 5, 8, min)).toISOString(), who_email: "a@x", year: 2027, month: 0, floor: 1, unit: "Unit 1", field: "tenant", old: "", new: "", ...o });
  it("joins typing into one change and drops what was put back", () => {
    const j = joinEdits([a(5, 30, { field: "rent", old: "7000", new: "6500" }), a(4, 29, { field: "rent", old: "6500", new: "7000" }), a(3, 2, { old: "Ja", new: "Jane W" }), a(2, 1, { old: "J", new: "Ja" }), a(1, 0, { old: "", new: "J" })]);
    expect(j).toHaveLength(1);
    expect(describeChange(j[0])).toBe("Floor 1, Unit 1: tenant from blank to Jane W");
  });
  it("keeps separate days and people apart, and never shows private values", () => {
    expect(joinEdits([a(2, 50, { old: "B", new: "C" }), a(1, 0, { old: "A", new: "B" })])).toHaveLength(2);
    expect(joinEdits([a(2, 1, { old: "B", new: "C", who_email: "b@x" }), a(1, 0, { old: "A", new: "B" })])).toHaveLength(2);
    expect(describeChange(joinEdits([a(1, 0, { field: "phone", old: null, new: null })])[0])).toBe("Floor 1, Unit 1: phone number changed");
  });
});

describe("asking about the building", () => {
  const rows = applyLedger(blankMonth(0, 2027).map((r) => ({ ...r, tenant: `Person ${"ABCDEFGH"[r.floor]}${r.unit.replace(/\D/g, "")}`, phone: "0712345678", idNo: "99887766", paid: r.floor === 3 || (r.floor === 4 && r.unit === "Unit 6") ? 0 : r.rent, vacant: r.floor === 4 && r.unit === "Unit 6" })), [], 2027, 0);
  rows.find((r) => r.floor === 3 && r.unit === "Unit 2")!.tenant = "Jane <b>Wanjiru</b> | x";
  const f = buildFacts({ year: 2027, month: 0, rows: [rows, ...Array(11).fill(null)], opening: new Map([["1|Unit 1", 900]]), spent: [{ month: 0, amount: 2500 }], repairs: [{ where: "Floor 1, Unit 1", title: "Tap", status: "Reported", days: 2, urgent: false }], now: new Date("2027-01-10T00:00:00Z") });
  const ask = (q: string) => answerLocally(q, f);
  it("answers everyday questions exactly", () => {
    expect(ask("Who hasn't paid on floor 3?")).toMatch(/^7 units on floor 3 have KSh 39,700 to pay for January/);
    expect(ask("who didn’t pay on floor 3")).toMatch(/^7 units on floor 3/);
    expect(ask("which floor has not been collected")).toBeNull();
    expect(ask("who still owes this month")).toMatch(/^7 units have/);
    expect(ask("Who owes on floor 2?")).toBe("Nobody on floor 2 owes anything for January.");
    expect(ask("total arrears")).toContain("KSh 40,600 with earlier months included");
    expect(ask("what is vacant?")).toContain("Floor 4, Unit 6");
    expect(ask("floor 1 unit 1")).toContain("With earlier months, KSh 900 is owed in all.");
    expect(ask("has Wanjiru paid?")).toBeTruthy();
    expect(ask("How much have we collected?")).toContain("of KSh 189,900 due (79%)");
    expect(ask("how much did we spend")).toContain("KSh 2,500");
    expect(ask("any repairs?")).toContain("Tap");
    expect(ask("how much was collected in March")).toBe("March 2027 was not opened.");
  });
  it("does not call anyone late before the due day", () => {
    expect(answerLocally("who owes", { ...f, beforeDue: true })).toContain("not late until after the 5th");
  });
  it("leaves what it can't do to the AI helper", () => {
    for (const q of ["Draft a reminder to Wanjiru", "Why did collections fall?", "Should I raise the rent?", "tell me a joke", ""]) expect(ask(q)).toBeNull();
  });
  it("never puts phone or ID numbers in what is sent out, and strips markup from names", () => {
    const t = factsAsText(f);
    expect(t).not.toMatch(/0712345678|99887766|<|>/);
    expect(t).toContain("3 | Unit 2 | Jane  b Wanjiru /b    x |");
  });
});

describe("backups", () => {
  it("makes a file Import backup can read, and refuses to save half of one", async () => {
    const table: Record<string, unknown[]> = { months: [{ year: 2027, month: 0, data: blankMonth(0, 2027) }], payments: [{ id: "p1", year: 2027, month: 0, floor: 1, unit: "Unit 1", amount: 100, source: "manual", receipt: "", paid_on: "01/01/2027", created_at: "2027-01-01T00:00:00Z" }], expenses: [], repairs: [], meter_readings: [], moveouts: [], settings: [] };
    const admin = (broken?: string) => ({ from: (t: string) => { const q = { select: () => q, order: () => q, range: () => Promise.resolve(t === broken ? { data: null, error: { message: "x" } } : { data: table[t], error: null }) }; return q; } }) as never;
    const file = await makeBackup(admin());
    expect(importBackup(file)).toEqual({ ok: true, keys: 2 });
    expect(JSON.parse(ls.getItem("menetekel:payments:2027")!)[0].amount).toBe(100);
    for (const t of ["months", "payments", "expenses", "repairs"]) await expect(makeBackup(admin(t))).rejects.toThrow(/could not be read/);
  });
  it("includes the new lists in a hand-made backup", () => {
    ls.setItem("menetekel:t:repairs", "[]"); ls.setItem("menetekel:t:other", "[]");
    expect(Object.keys(JSON.parse(exportBackup()).data)).toEqual(["menetekel:t:repairs"]);
  });
  it("lets only the scheduler in", () => {
    vi.stubEnv("CRON_SECRET", ""); expect(fromCron("Bearer ")).toBe(false);
    vi.stubEnv("CRON_SECRET", "a-long-enough-secret");
    expect(fromCron("Bearer a-long-enough-secret")).toBe(true);
    expect(fromCron("Bearer wrong")).toBe(false); expect(fromCron(null)).toBe(false);
    vi.unstubAllEnvs();
  });
});
