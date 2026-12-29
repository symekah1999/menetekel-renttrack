import { MRI_MAX_YEAR, MRI_MIN_YEAR } from "./tax";

export interface SimInput {
  rents: number[]; // monthly rent of every unit in the building
  rentPct: number; // change in rents, percent
  vacant: number; // units standing empty all year
  collectPct: number; // share of what is charged that comes in
  expenses: number; // per month
  taxPct: number;
}
export interface SimResult { charged: number; received: number; tax: number; expenses: number; net: number; taxNote: "below" | "above" | null }

/** One year of rent under a set of assumptions. Water is left out: it is passed on, not earned. */
export function simulateYear(x: SimInput): SimResult {
  const n = x.rents.length;
  const roll = x.rents.reduce((s, r) => s + r, 0) * (1 + x.rentPct / 100);
  const let_ = n > 0 ? Math.max(0, n - x.vacant) / n : 0; // an empty unit is taken to be an average one
  const charged = Math.round(roll * let_ * 12);
  const received = Math.round((charged * x.collectPct) / 100);
  const taxNote = received < MRI_MIN_YEAR ? "below" : received > MRI_MAX_YEAR ? "above" : null;
  const tax = taxNote ? 0 : Math.round((received * x.taxPct) / 100);
  const expenses = Math.round(x.expenses * 12);
  return { charged, received, tax, expenses, net: received - tax - expenses, taxNote };
}

/** How many units could stand empty before a rent rise earns less than no rise at all. */
export function vacanciesToCancel(x: SimInput): number | null {
  if (x.rentPct <= 0) return null;
  const n = x.rents.length;
  const lets = n - x.vacant;
  // lets * 1 = (lets - k) * (1 + p)
  return lets - lets / (1 + x.rentPct / 100);
}
