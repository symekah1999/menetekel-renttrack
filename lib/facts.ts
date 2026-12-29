import { FLOORS, MONTHS, PROPERTY, unitsForFloor } from "./config";
import type { EffEntry } from "./store";
import { monthDue } from "./store";
import { unitState } from "./status";
import { isBeforeDue } from "./due";

/** The building's figures, worked out once and used both by the built-in answers and by the AI helper. */
export interface UnitFact { floor: number; unit: string; tenant: string; vacant: boolean; rent: number; water: number; due: number; paid: number; balance: number; total: number }
export interface Facts {
  year: number; month: number; opened: boolean; beforeDue: boolean;
  due: number; paid: number; occupied: number; clear: number; vacant: number; totalOwed: number;
  units: UnitFact[];
  months: { month: number; charged: number; collected: number }[];
  spent: { month: number; amount: number }[];
  repairs: { where: string; title: string; status: string; days: number; urgent: boolean }[];
}

export function buildFacts(x: {
  year: number; month: number; rows: (EffEntry[] | null)[]; opening: Map<string, number>;
  spent: { month: number; amount: number }[]; repairs: Facts["repairs"]; now?: Date;
}): Facts {
  const here = x.rows[x.month] ?? null;
  const units: UnitFact[] = [];
  for (const f of FLOORS) for (const u of unitsForFloor(f)) {
    const k = `${f}|${u.label}`;
    const e = here?.find((r) => r.floor === f && r.unit === u.label);
    let total = x.opening.get(k) ?? 0;
    for (let m = 0; m <= x.month; m++) { const r = x.rows[m]?.find((q) => q.floor === f && q.unit === u.label); if (r) total += unitState(r, true).balance; }
    units.push({ floor: f, unit: u.label, tenant: e?.tenant ?? "", vacant: !!e?.vacant, rent: e?.rent ?? u.rent, water: e?.water ?? 0, due: e ? monthDue(e) : 0, paid: e?.paid ?? 0, balance: e ? unitState(e, true).balance : 0, total });
  }
  const occ = units.filter((u) => !u.vacant);
  return {
    year: x.year, month: x.month, opened: !!here, beforeDue: isBeforeDue(x.year, x.month, PROPERTY.dueDay, x.now),
    due: occ.reduce((s, u) => s + u.due, 0), paid: units.reduce((s, u) => s + u.paid, 0), occupied: occ.length,
    clear: here ? occ.filter((u) => u.balance <= 0).length : 0, vacant: units.length - occ.length,
    totalOwed: units.reduce((s, u) => s + Math.max(0, u.total), 0), units,
    months: x.rows.map((r, m) => ({ month: m, charged: r ? r.reduce((s, e) => s + monthDue(e), 0) : 0, collected: r ? r.reduce((s, e) => s + e.paid, 0) : 0 })).filter((m) => x.rows[m.month]),
    spent: x.spent, repairs: x.repairs,
  };
}

/** The same figures as text for the AI helper. Phone numbers, ID numbers and emails are never included. */
export function factsAsText(f: Facts): string {
  const n = (v: number) => v.toLocaleString("en-US");
  return [
    `Building: ${PROPERTY.name}, Nairobi. Manager: ${PROPERTY.manager}. Rent is due on the ${PROPERTY.dueDay}th. All money is in Kenyan shillings (KSh).`,
    `Month shown: ${MONTHS[f.month]} ${f.year}${f.opened ? "" : " (not opened yet)"}. ${f.beforeDue ? "The due date has not passed, so nobody is late for this month." : "The due date has passed."}`,
    `This month: due ${n(f.due)}, collected ${n(f.paid)}, ${f.clear} of ${f.occupied} occupied units clear, ${f.vacant} vacant.`,
    `Owed in all, earlier months included: ${n(f.totalOwed)}.`,
    "Units (floor | unit | tenant | rent | water | due this month | paid this month | balance this month | owed in all):",
    ...f.units.map((u) => (u.vacant ? `${u.floor} | ${u.unit} | VACANT | ${n(u.rent)} | - | - | - | - | ${n(u.total)}` : `${u.floor} | ${u.unit} | ${u.tenant.replace(/[|\n\r<>]/g, " ").slice(0, 60) || "no name"} | ${n(u.rent)} | ${n(u.water)} | ${n(u.due)} | ${n(u.paid)} | ${n(u.balance)} | ${n(u.total)}`)),
    `Months this year (charged, collected): ${f.months.map((m) => `${MONTHS[m.month]} ${n(m.charged)}, ${n(m.collected)}`).join("; ") || "none"}.`,
    `Running costs this year: ${f.spent.map((s) => `${MONTHS[s.month]} ${n(s.amount)}`).join("; ") || "none recorded"}.`,
    `Open repairs: ${f.repairs.map((r) => `${r.where}: ${r.title.replace(/[\n\r<>]/g, " ")} (${r.status}, ${r.days} days${r.urgent ? ", urgent" : ""})`).join("; ") || "none"}.`,
  ].join("\n");
}
