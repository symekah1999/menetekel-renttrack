import { FLOORS, unitsForFloor, PROPERTY } from "./config";
import { plannedRentsFor, readPlans } from "./rentPlan";
import { Payment, ledgerTotal, receiptsFor } from "./ledger";

export interface Entry {
  floor: number;
  unit: string;
  rent: number;
  merged: boolean;
  tenant: string;
  phone: string;
  water: number; // water + other charges for the month
  paid: number;
  date: string;
  receipt: string;
  vacant: boolean;
  /** Tenant profile details, filled in on the Tenants page (all optional). */
  idNo?: string;
  email?: string;
  moveIn?: string; // yyyy-mm-dd
  workplace?: string; // place of work, printed on the tenancy agreement
  deposit?: number;
  notes?: string;
  /** Epoch ms of the last edit, used to merge edits made on different devices. */
  ts?: number;
}

/**
 * A month row with the payments ledger folded in. `paid` is the grand total
 * (typed amount + ledger rows), so totals and exports can treat it exactly
 * like the old `paid` field. `receipt` lists every live receipt for the month. Never save one of these back as a
 * month record: that would double-count the ledger.
 */
export interface EffEntry extends Entry {
  manualPaid: number;
  ledgerPaid: number;
}

export type MonthData = Entry[];

const PREFIX = "menetekel";
const YEAR_KEY = `${PREFIX}:activeYear`;
const YEAR_PICKED_KEY = `${PREFIX}:activeYearPickedIn`;
/** The first year the app can hold records for. */
export const FIRST_YEAR = 2025;

/* ---------- year management ---------- */

/** The year it is now, in Nairobi. */
export function calendarYear(now: Date = new Date()): number {
  return new Date(now.getTime() + 3 * 3600_000).getUTCFullYear();
}

/**
 * The year the app works on: this year, unless another one was picked in
 * Settings. A pick lasts only for the calendar year it was made in, so the app
 * always moves to the new year by itself on 1 January.
 */
export function getActiveYear(now: Date = new Date()): number {
  const current = calendarYear(now);
  if (typeof window === "undefined") return current;
  try {
    const y = parseInt(localStorage.getItem(YEAR_KEY) ?? "", 10);
    const pickedIn = parseInt(localStorage.getItem(YEAR_PICKED_KEY) ?? "", 10);
    return pickedIn === current && y >= 2024 && y <= 2100 ? y : current;
  } catch {
    return current;
  }
}

export function setActiveYear(y: number, now: Date = new Date()): void {
  if (typeof window === "undefined") return;
  const current = calendarYear(now);
  try {
    if (y === current) {
      // Back to normal: follow the calendar again.
      localStorage.removeItem(YEAR_KEY);
      localStorage.removeItem(YEAR_PICKED_KEY);
    } else {
      localStorage.setItem(YEAR_KEY, String(y));
      localStorage.setItem(YEAR_PICKED_KEY, String(current));
    }
  } catch {
    /* storage blocked */
  }
}

/** Fired when the year being worked on changes. */
export const YEAR_EVENT = "menetekel:year";

/** The month before or after, crossing 1 January. Null at either end of the records. */
export function stepMonth(year: number, month: number, by: 1 | -1, now: Date = new Date()): { year: number; month: number } | null {
  const i = year * 12 + month + by;
  const y = Math.floor(i / 12), m = i % 12;
  if (y === year) return { year: y, month: m };
  if (y < FIRST_YEAR || y > calendarYear(now)) return null;
  if (y < year && !Array.from({ length: 12 }, (_, k) => k).some((k) => hasMonthData(k, y))) return null;
  return { year: y, month: m };
}

/** Work on another year, and tell every open part of the page. */
export function switchYear(y: number): void {
  setActiveYear(y);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(YEAR_EVENT));
}

/** Every year with records to keep in step with the cloud, so old balances are never missed. */
export function recordYears(now: Date = new Date()): number[] {
  const last = Math.max(calendarYear(now), getActiveYear(now));
  return Array.from({ length: last - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
}

/* ---------- month storage ---------- */

function key(mi: number, year = getActiveYear()): string {
  return `${PREFIX}:${year}:${mi}`;
}

export function defaultDate(mi: number, year = getActiveYear()): string {
  const mm = String(mi + 1).padStart(2, "0");
  const dd = String(PROPERTY.dueDay).padStart(2, "0");
  return `${dd}/${mm}/${year}`;
}

function normalize(e: Partial<Entry>, mi: number, year: number): Entry {
  return {
    floor: e.floor ?? 0,
    unit: e.unit ?? "",
    rent: e.rent ?? 0,
    merged: !!e.merged,
    tenant: e.tenant ?? "",
    phone: e.phone ?? "",
    water: e.water ?? 0,
    paid: e.paid ?? 0,
    date: e.date ?? defaultDate(mi, year),
    receipt: e.receipt ?? "",
    vacant: !!e.vacant,
    ...(e.idNo ? { idNo: e.idNo } : {}),
    ...(e.email ? { email: e.email } : {}),
    ...(e.moveIn ? { moveIn: e.moveIn } : {}),
    ...(e.workplace ? { workplace: e.workplace } : {}),
    ...(e.deposit ? { deposit: e.deposit } : {}),
    ...(e.notes ? { notes: e.notes } : {}),
    ...(typeof e.ts === "number" ? { ts: e.ts } : {}),
  };
}

export function hasMonthData(mi: number, year = getActiveYear()): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(key(mi, year)) !== null;
}

/** Latest saved month before (year, mi), same year first then previous year. */
function previousSavedMonth(mi: number, year: number): { year: number; month: number; data: MonthData } | null {
  for (let m = mi - 1; m >= 0; m--) {
    if (hasMonthData(m, year)) return { year, month: m, data: loadMonth(m, year) };
  }
  for (let m = 11; m >= 0; m--) {
    if (hasMonthData(m, year - 1)) return { year: year - 1, month: m, data: loadMonth(m, year - 1) };
  }
  return null;
}

export function blankMonth(mi: number, year = getActiveYear()): MonthData {
  const prev = previousSavedMonth(mi, year);
  const planned = typeof window === "undefined" ? {} : plannedRentsFor(readPlans(), year, mi, prev);
  const rows: Entry[] = [];
  for (const f of FLOORS) {
    for (const u of unitsForFloor(f)) {
      const carry = prev?.data.find((r) => r.floor === f && r.unit === u.label);
      rows.push({
        floor: f,
        unit: u.label,
        // A new month copies the rent from the month before, unless a change was planned for it.
        rent: planned[`${f}|${u.label}`] ?? carry?.rent ?? u.rent,
        merged: !!u.merged,
        tenant: carry?.tenant ?? "",
        phone: carry?.phone ?? "",
        water: 0,
        paid: 0,
        date: defaultDate(mi, year),
        receipt: "",
        vacant: carry?.vacant ?? false,
        // The tenant's profile follows the unit into each newly opened month.
        ...(carry?.idNo ? { idNo: carry.idNo } : {}),
        ...(carry?.email ? { email: carry.email } : {}),
        ...(carry?.moveIn ? { moveIn: carry.moveIn } : {}),
        ...(carry?.workplace ? { workplace: carry.workplace } : {}),
        ...(carry?.deposit ? { deposit: carry.deposit } : {}),
        ...(carry?.notes ? { notes: carry.notes } : {}),
      });
    }
  }
  return rows;
}

export function loadMonth(mi: number, year = getActiveYear()): MonthData {
  if (typeof window === "undefined") return blankMonth(mi, year);
  try {
    const raw = localStorage.getItem(key(mi, year));
    if (!raw) return blankMonth(mi, year);
    const parsed = JSON.parse(raw) as Partial<Entry>[];
    if (!Array.isArray(parsed) || parsed.length === 0) return blankMonth(mi, year);
    return parsed.map((e) => normalize(e, mi, year));
  } catch {
    return blankMonth(mi, year);
  }
}

/** Cloud uploads are debounced so typing a tenant's name isn't one request per letter. */
const pushTimers = new Map<string, ReturnType<typeof setTimeout>>();
const PUSH_DELAY_MS = 700;

export function saveMonth(mi: number, data: MonthData, year = getActiveYear()): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key(mi, year), JSON.stringify(data));
  } catch {
    /* storage full or blocked */
  }
  // Remember that this month has edits the cloud hasn't seen, then send them
  // shortly. If the device is offline the mark stays and a later load retries.
  const slot = `${year}:${mi}`;
  const pending = pushTimers.get(slot);
  if (pending) clearTimeout(pending);
  import("./cloud")
    .then((c) =>
      c.markDirty(year, mi).then(() => {
        pushTimers.set(
          slot,
          setTimeout(() => {
            pushTimers.delete(slot);
            // Always send what is stored now, not what was typed 700ms ago.
            const latest = localStorage.getItem(key(mi, year));
            const body = latest ? (JSON.parse(latest) as MonthData) : data;
            c.pushMonth(year, mi, body).catch(() => { /* retried later */ });
          }, PUSH_DELAY_MS)
        );
      })
    )
    .catch(() => { /* offline - localStorage still holds the data */ });
}

/* ---------- payments ledger (local cache) ---------- */

const payKey = (year: number) => `${PREFIX}:payments:${year}`;

export function loadPayments(year = getActiveYear()): Payment[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(payKey(year));
    const parsed = raw ? (JSON.parse(raw) as Payment[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePayments(year: number, list: Payment[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(payKey(year), JSON.stringify(list));
  } catch {
    /* storage full or blocked */
  }
}

/** Fold ledger rows into month rows. Pure. */
export function applyLedger(
  rows: Entry[],
  payments: Payment[],
  year: number,
  mi: number
): EffEntry[] {
  return rows.map((r) => {
    const ledgerPaid = ledgerTotal(payments, year, mi, r.floor, r.unit);
    const receipts = [r.receipt, ...receiptsFor(payments, year, mi, r.floor, r.unit)].filter(Boolean);
    return { ...r, manualPaid: r.paid, ledgerPaid, paid: r.paid + ledgerPaid, receipt: receipts.join(" ") };
  });
}

/** A month as the rest of the app should see it: typed amounts + ledger. */
export function loadMonthEffective(mi: number, year = getActiveYear()): EffEntry[] {
  return applyLedger(loadMonth(mi, year), loadPayments(year), year, mi);
}

/** What a unit is charged for a month: rent plus water and other charges, nothing if vacant. */
export function monthDue(e: Entry): number {
  return e.vacant ? 0 : e.rent + e.water;
}

/* ---------- totals ---------- */

export interface Totals {
  monthCharges: number; // rent + water for occupied units this month
  totalDue: number; // same as monthCharges: each month stands on its own
  paid: number;
  balance: number; // totalDue - paid (negative = this month was overpaid)
  rate: number; // paid / totalDue
  fullyPaid: number;
  defaulters: number;
  occupied: number;
  vacant: number;
}

export function computeTotals(rows: MonthData): Totals {
  let due = 0, paid = 0, fullyPaid = 0, defaulters = 0, occupied = 0, vacant = 0;
  for (const r of rows) {
    const d = monthDue(r);
    due += d;
    paid += r.paid;
    // A vacant unit owes nothing, so it is neither clear nor behind: only occupied units are counted.
    if (r.vacant) { vacant++; continue; }
    occupied++;
    if (d - r.paid <= 0) fullyPaid++;
    else defaulters++;
  }
  return {
    monthCharges: due, totalDue: due, paid,
    balance: due - paid,
    rate: due > 0 ? Math.round((paid / due) * 100) : 100,
    fullyPaid, defaulters, occupied, vacant,
  };
}

export function monthTotalsFull(mi: number, year = getActiveYear()): Totals {
  return computeTotals(loadMonthEffective(mi, year));
}

export function floorTotalsFull(mi: number, floor: number, year = getActiveYear()): Totals {
  const rows = loadMonthEffective(mi, year).filter((r) => r.floor === floor);
  return computeTotals(rows);
}

/* ---------- backup / restore ---------- */

/** Keys that hold real records (months, ledgers, repairs, meter readings, move-outs, settings, active year), not sync bookkeeping. */
const DATA_KEY = /^menetekel:(\d{4}:\d{1,2}|(?:payments|expenses):\d{4}|t:(?:settings|repairs|meter_readings|moveouts)|activeYear)$/;

export function exportBackup(): string {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && DATA_KEY.test(k)) data[k] = localStorage.getItem(k) ?? "";
  }
  return JSON.stringify(
    { app: "menetekel-renttrack", version: 5, exportedAt: new Date().toISOString(), data },
    null,
    2
  );
}

export function importBackup(json: string): { ok: boolean; keys: number; error?: string } {
  try {
    const parsed = JSON.parse(json) as { app?: string; data?: Record<string, string> };
    if (parsed.app !== "menetekel-renttrack" || !parsed.data) {
      return { ok: false, keys: 0, error: "Not a Menetekel backup file." };
    }
    let n = 0;
    for (const [k, v] of Object.entries(parsed.data)) {
      if (DATA_KEY.test(k)) {
        localStorage.setItem(k, v);
        n++;
      }
    }
    return { ok: true, keys: n };
  } catch {
    return { ok: false, keys: 0, error: "File could not be read as JSON." };
  }
}

/* ---------- WhatsApp helper ---------- */

export function whatsAppLink(
  e: Entry,
  balance: number,
  monthName: string,
  year: number,
  scope: "month" | "cumulative" = "month"
): string {
  const msg =
    `Hello ${e.tenant || "tenant"}, greetings from ${PROPERTY.name}. ` +
    (scope === "cumulative"
      ? `Your outstanding rent balance for ${e.unit} (Floor ${e.floor}) up to ${monthName} ${year} is KSh ${balance.toLocaleString()}. `
      : `Your ${monthName} ${year} balance for ${e.unit} (Floor ${e.floor}) is KSh ${balance.toLocaleString()}. `) +
    `Kindly clear it via ${PROPERTY.paymentMode} at your earliest convenience. Thank you.`;
  const digits = e.phone.replace(/\D/g, "");
  const intl = digits.startsWith("0") ? "254" + digits.slice(1) : digits;
  return intl.length >= 9
    ? `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
}
