import { beforeEach, describe, expect, it } from "vitest";
import { installBrowserStub } from "./helpers";
import { blankMonth, calendarYear, getActiveYear, recordYears, setActiveYear } from "@/lib/store";
import { buildCumulative, earlierBalance, earlierYearCells, loadCumulative, openingBalances } from "@/lib/cumulative";
import { ageDebts } from "@/lib/ageing";
import { PAGE, fetchAll } from "@/lib/fetchAll";
import type { Entry } from "@/lib/store";

const ls = installBrowserStub();
beforeEach(() => ls.clear());

const dec2026 = new Date("2026-12-31T20:59:00Z"); // 23:59 in Nairobi
const jan2027 = new Date("2026-12-31T21:01:00Z"); // 00:01 in Nairobi

/** Save a month where everyone has paid, except as `edit` says. */
function put(year: number, m: number, edit: (r: Entry) => Partial<Entry> = () => ({})) {
  const rows = blankMonth(m, year).map((r) => ({ ...r, paid: r.rent, ...edit(r) }));
  ls.setItem(`menetekel:${year}:${m}`, JSON.stringify(rows));
}
const is = (r: Entry, f: number, u: string) => r.floor === f && r.unit === u;

describe("moving to a new year", () => {
  it("switches at midnight in Nairobi", () => {
    expect(calendarYear(dec2026)).toBe(2026);
    expect(calendarYear(jan2027)).toBe(2027);
    expect(getActiveYear(dec2026)).toBe(2026);
    expect(getActiveYear(jan2027)).toBe(2027);
  });
  it("ignores a year saved by an earlier version of the app", () => {
    ls.setItem("menetekel:activeYear", "2026");
    expect(getActiveYear(jan2027)).toBe(2027);
  });
  it("keeps a year picked in Settings, but only until the next 1 January", () => {
    setActiveYear(2025, dec2026);
    expect(getActiveYear(dec2026)).toBe(2025);
    expect(getActiveYear(jan2027)).toBe(2027);
    setActiveYear(2026, jan2027);
    expect(getActiveYear(jan2027)).toBe(2026);
    setActiveYear(2027, jan2027);
    expect(getActiveYear(jan2027)).toBe(2027);
    expect(getActiveYear(new Date("2028-02-01T00:00:00Z"))).toBe(2028);
  });
  it("keeps every year of records in step", () => {
    expect(recordYears(jan2027)).toEqual([2025, 2026, 2027]);
  });
  it("copies tenants and rents into January", () => {
    put(2026, 11, (r) => (is(r, 2, "Unit 3") ? { tenant: "Jane", phone: "0712345678", rent: 5200 } : {}));
    const jan = blankMonth(0, 2027).find((r) => is(r, 2, "Unit 3"))!;
    expect(jan).toMatchObject({ tenant: "Jane", phone: "0712345678", rent: 5200, paid: 0 });
  });
});

describe("balances brought forward", () => {
  it("starts the year with what was owed, and keeps January's own due separate", () => {
    put(2026, 10, (r) => (is(r, 1, "Unit 2") ? { paid: r.rent - 1000 } : {}));
    put(2026, 11, (r) => (is(r, 1, "Unit 2") ? { paid: r.rent - 500 } : is(r, 0, "Unit 1") ? { paid: r.rent + 700 } : {}));
    put(2027, 0);
    const c = loadCumulative(0, 2027);
    const u = c.units.find((x) => x.floor === 1 && x.unit === "Unit 2")!;
    expect(u.broughtForward).toBe(1500);
    expect(u.cells[0].due).toBe(4800); // January is charged its own rent only
    expect(u.balance).toBe(1500);
    expect(c.totals.broughtForward).toBe(800); // 1,500 owed less 700 paid ahead
    expect(c.totals.outstanding).toBe(800);
    expect(earlierBalance(c, 1, "Unit 2", 0)).toBe(1500);
  });
  it("matches what the year before ended on, and adds up over several years", () => {
    put(2025, 11, (r) => (is(r, 3, "Unit 4") ? { paid: 0 } : {}));
    put(2026, 5, (r) => (is(r, 3, "Unit 4") ? { paid: r.rent - 800 } : {}));
    const end = loadCumulative(11, 2026);
    const open = openingBalances(2027);
    for (const u of end.units) expect(open.get(`${u.floor}|${u.unit}`) ?? 0).toBe(u.balance);
    expect(open.get("3|Unit 4")).toBe(5600);
  });
  it("still names the tenant before January is opened", () => {
    put(2026, 11, () => ({ tenant: "Jane", paid: 0 }));
    expect(loadCumulative(0, 2027).units.every((u) => u.tenant === "Jane")).toBe(true);
  });
  it("changes nothing when there is no earlier year", () => {
    put(2026, 0, () => ({ paid: 0 }));
    const c = loadCumulative(0, 2026);
    expect(c.totals.broughtForward).toBe(0);
    expect(c.totals.outstanding).toBe(c.totals.billed);
    expect(buildCumulative(Array(12).fill(null), 11).totals.outstanding).toBe(0);
  });
  it("keeps ageing a December debt in January", () => {
    put(2026, 11, (r) => (is(r, 1, "Unit 2") ? { paid: r.rent - 500 } : {}));
    const cells = earlierYearCells(2027).get("1|Unit 2")!;
    expect(cells).toEqual([{ month: -1, balance: 500, vacant: false }]);
    expect(ageDebts(cells, 2027, 5, new Date("2027-01-20T00:00:00Z"))).toEqual([0, 500, 0, 0]); // 46 days
  });
});

describe("fetchAll", () => {
  const table = (n: number) => (from: number, to: number) =>
    Promise.resolve({ data: Array.from({ length: n }, (_, id) => ({ id })).slice(from, to + 1), error: null });
  it("reads past the 1,000 row limit", async () => {
    expect(await fetchAll(table(PAGE * 2 + 5))).toHaveLength(PAGE * 2 + 5);
    expect(await fetchAll(table(PAGE))).toHaveLength(PAGE);
    expect(await fetchAll(table(0))).toEqual([]);
  });
  it("returns nothing, not half the table, when a page fails", async () => {
    let said = "";
    const r = await fetchAll((f, t) => (f === 0 ? table(PAGE * 2)(f, t) : Promise.resolve({ data: null, error: { message: "offline" } })), (m) => { said = m; });
    expect(r).toBeNull();
    expect(said).toBe("offline");
  });
});
