import { FLOORS, unitsForFloor } from "./config";
import { EffEntry, FIRST_YEAR, loadMonthEffective, hasMonthData, loadMonth, getActiveYear } from "./store";
import type { DebtCell } from "./ageing";
import { UnitStatus, unitState } from "./status";

/**
 * Cumulative view: what each unit has been charged and has paid across the
 * opened months of a year, plus whatever it owed when the year began. Months themselves stand alone; this is the one
 * place where they are added together.
 */

export interface MonthCell {
  month: number; // 0-11
  opened: boolean;
  due: number;
  paid: number;
  balance: number;
  status: UnitStatus;
}

export interface UnitCumulative {
  floor: number;
  unit: string;
  merged: boolean;
  tenant: string;
  broughtForward: number; // owed at the end of the year before (negative = ahead)
  billed: number; // total charged over the opened months
  paid: number;
  balance: number; // brought forward + billed - paid (negative = ahead)
  monthsOwing: number; // opened months in which this unit still owes
  cells: MonthCell[]; // always 12, so months line up across units
}

export interface CumulativeTotals {
  billed: number;
  paid: number;
  broughtForward: number; // building total owed at the end of the year before
  outstanding: number; // building total, net of any overpayments
  rate: number; // paid / billed, 0-100
  unitsOwing: number; // units whose cumulative balance is above zero
  monthsOpened: number;
}

export interface CumulativePoint {
  month: number;
  billed: number; // running totals up to and including this month
  paid: number;
  opened: boolean;
}

export interface Cumulative {
  units: UnitCumulative[];
  totals: CumulativeTotals;
  series: CumulativePoint[];
}

/**
 * Build the cumulative view from twelve month slots (null = month not opened),
 * counting months 0..through inclusive. Pure, so it can be tested without a browser.
 */
export function buildCumulative(months: (EffEntry[] | null)[], through: number, opening?: Map<string, number>): Cumulative {
  const last = Math.max(0, Math.min(11, through));
  const units: UnitCumulative[] = [];

  for (const f of FLOORS) {
    for (const def of unitsForFloor(f)) {
      let tenant = "";
      let billed = 0, paid = 0, monthsOwing = 0;
      const cells: MonthCell[] = [];
      for (let m = 0; m < 12; m++) {
        const rows = m <= last ? months[m] : null;
        const e = rows?.find((r) => r.floor === f && r.unit === def.label);
        if (!rows || !e) {
          cells.push({ month: m, opened: false, due: 0, paid: 0, balance: 0, status: "none" });
          continue;
        }
        if (e.tenant) tenant = e.tenant;
        const st = unitState(e, true);
        billed += st.due;
        paid += st.paid;
        if (st.balance > 0) monthsOwing++;
        cells.push({ month: m, opened: true, due: st.due, paid: st.paid, balance: st.balance, status: st.status });
      }
      const broughtForward = opening?.get(`${f}|${def.label}`) ?? 0;
      units.push({ floor: f, unit: def.label, merged: !!def.merged, tenant, broughtForward, billed, paid, balance: broughtForward + billed - paid, monthsOwing, cells });
    }
  }

  let billedAll = 0, paidAll = 0, monthsOpened = 0;
  const series: CumulativePoint[] = [];
  for (let m = 0; m < 12; m++) {
    const opened = m <= last && !!months[m];
    if (opened) {
      monthsOpened++;
      for (const u of units) {
        billedAll += u.cells[m].due;
        paidAll += u.cells[m].paid;
      }
    }
    series.push({ month: m, billed: billedAll, paid: paidAll, opened });
  }

  const broughtForward = units.reduce((s, u) => s + u.broughtForward, 0);
  return {
    units,
    totals: {
      broughtForward,
      billed: billedAll,
      paid: paidAll,
      outstanding: broughtForward + billedAll - paidAll,
      rate: billedAll > 0 ? Math.round((paidAll / billedAll) * 100) : 100,
      unitsOwing: units.filter((u) => u.balance > 0).length,
      monthsOpened,
    },
    series,
  };
}

/**
 * Each unit's month balances from the years before `year`. Months are counted
 * from January of `year`, so December of the year before is -1.
 */
export function earlierYearCells(year = getActiveYear()): Map<string, (DebtCell & { vacant: boolean })[]> {
  const out = new Map<string, (DebtCell & { vacant: boolean })[]>();
  for (let y = FIRST_YEAR; y < year; y++) {
    for (let m = 0; m < 12; m++) {
      if (!hasMonthData(m, y)) continue;
      for (const e of loadMonthEffective(m, y)) {
        const k = `${e.floor}|${e.unit}`;
        const list = out.get(k) ?? [];
        list.push({ month: (y - year) * 12 + m, balance: unitState(e, true).balance, vacant: e.vacant });
        out.set(k, list);
      }
    }
  }
  return out;
}

/** What each unit owed (or was ahead by) when `year` began. */
export function openingBalances(year = getActiveYear()): Map<string, number> {
  const out = new Map<string, number>();
  for (const [k, cells] of earlierYearCells(year)) out.set(k, cells.reduce((s, c) => s + c.balance, 0));
  return out;
}

/**
 * What one tenant owed when `year` began, counting back only while the same
 * person was in the unit, so a statement never carries someone else's debt.
 */
export function sameTenantBalance(year: number, floor: number, unit: string, tenant: string): number {
  const name = tenant.trim().toLowerCase();
  let sum = 0;
  for (let i = year * 12 - 1; i >= FIRST_YEAR * 12; i--) {
    const y = Math.floor(i / 12), m = i % 12;
    if (!hasMonthData(m, y)) continue;
    const e = loadMonthEffective(m, y).find((r) => r.floor === floor && r.unit === unit);
    if (!e || e.vacant || e.tenant.trim().toLowerCase() !== name) break;
    sum += unitState(e, true).balance;
  }
  return sum;
}

/** Read the active year's saved months and build the cumulative view. */
export function loadCumulative(through: number, year = getActiveYear()): Cumulative {
  const months = Array.from({ length: 12 }, (_, m) =>
    m <= through && hasMonthData(m, year) ? loadMonthEffective(m, year) : null
  );
  const cum = buildCumulative(months, through, openingBalances(year));
  // Before the year's first month is opened, name whoever was there last.
  if (cum.totals.monthsOpened === 0) {
    const last = loadMonth(through, year);
    for (const u of cum.units) u.tenant = last.find((r) => r.floor === u.floor && r.unit === u.unit)?.tenant ?? "";
  }
  return cum;
}

/** What a unit still owed from the months before `month` (0 if none), earlier years included. */
export function earlierBalance(cum: Cumulative, floor: number, unit: string, month: number): number {
  const u = cum.units.find((x) => x.floor === floor && x.unit === unit);
  if (!u) return 0;
  return u.cells.filter((c) => c.opened && c.month < month).reduce((s, c) => s + c.balance, u.broughtForward);
}

/** Rent and water this tenant owes up to and including `month`, counting only the months they lived here. */
export function owedByTenant(year: number, month: number, floor: number, unit: string, tenant: string): number {
  const name = tenant.trim().toLowerCase();
  let sum = 0;
  for (let m = month; m >= 0; m--) {
    if (!hasMonthData(m, year)) continue;
    const e = loadMonthEffective(m, year).find((r) => r.floor === floor && r.unit === unit);
    if (!e || e.vacant || e.tenant.trim().toLowerCase() !== name) return sum;
    sum += unitState(e, true).balance;
  }
  return sum + sameTenantBalance(year, floor, unit, tenant);
}
