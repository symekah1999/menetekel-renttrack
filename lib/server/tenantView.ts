import { createHash, randomBytes } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MONTHS } from "../config";
import { accountFor } from "../account";
import { reversedIds } from "../ledger";
import { EffEntry, applyLedger, monthDue } from "../store";
import { readBooks } from "./building";

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export interface Stay { floor: number; unit: string; tenant: string; phone: string; months: { year: number; month: number; row: EffEntry; receipts: { on: string; amount: number; receipt: string }[] }[]; owed: number; now: { year: number; month: number } }

/** One tenant's own months in one unit, counting back only while it was them. Null once they have left. */
export async function readStay(admin: SupabaseClient, floor: number, unit: string, tenant: string, today: { year: number; month: number }): Promise<Stay | null> {
  const books = await readBooks(admin);
  if (!books) throw new Error("The records could not be read.");
  const at = (x: { year: number; month: number }) => x.year * 12 + x.month;
  const seen = books.months.filter((b) => at(b) <= at(today)).sort((a, b) => at(b) - at(a));
  const months: Stay["months"] = [];
  for (const b of seen) {
    const row = applyLedger(b.data.filter((r) => r.floor === floor && r.unit === unit), books.payments, b.year, b.month)[0];
    if (!row || row.vacant || !same(row.tenant, tenant)) break;
    const mine = books.payments.filter((p) => p.year === b.year && p.month === b.month && p.floor === floor && p.unit === unit);
    const gone = reversedIds(mine);
    months.push({ year: b.year, month: b.month, row, receipts: mine.filter((p) => p.source !== "reversal" && !gone.has(p.id)).map((p) => ({ on: p.paidOn, amount: p.amount, receipt: p.receipt })) });
  }
  if (!months.length) return null;
  return { floor, unit, tenant: months[0].row.tenant, phone: months[0].row.phone, months, owed: months.reduce((s, m) => s + monthDue(m.row) - m.row.paid, 0), now: today };
}

/** Every unit whose tenant this month has this phone number. */
export async function staysByPhone(admin: SupabaseClient, phone: string, today: { year: number; month: number }, normal: (s: string) => string | null): Promise<Stay[]> {
  const books = await readBooks(admin);
  if (!books) throw new Error("The records could not be read.");
  const at = (x: { year: number; month: number }) => x.year * 12 + x.month;
  const latest = books.months.filter((b) => at(b) <= at(today)).sort((a, b) => at(b) - at(a))[0];
  const rows = (latest?.data ?? []).filter((r) => !r.vacant && r.tenant?.trim() && normal(r.phone ?? "") === phone);
  const out: Stay[] = [];
  for (const r of rows) { const s = await readStay(admin, r.floor, r.unit, r.tenant, today); if (s) out.push(s); }
  return out;
}

/** What a tenant may see: their own charges and payments. No phone, ID, notes, deposit or neighbours. */
export function publicStay(s: Stay) {
  return {
    name: s.tenant.trim().split(/\s+/)[0], floor: s.floor, unit: s.unit, account: accountFor(s.floor, s.unit), owed: s.owed,
    months: s.months.slice(0, 13).map((m) => ({ label: `${MONTHS[m.month]} ${m.year}`, rent: m.row.rent, water: m.row.water, paid: m.row.paid, balance: monthDue(m.row) - m.row.paid, receipts: m.receipts })),
  };
}

/** Allow this many actions of a kind in a time window, counting them as it goes. Fails closed. */
export async function allow(admin: SupabaseClient, who: string, kind: string, max: number, minutes: number): Promise<boolean> {
  const since = new Date(Date.now() - minutes * 60_000).toISOString();
  const { count, error } = await admin.from("inbound").select("id", { count: "exact", head: true }).eq("who", who).eq("kind", kind).gte("at", since);
  if (error || (count ?? 0) >= max) return false;
  return !(await admin.from("inbound").insert({ id: `${kind}-${randomBytes(12).toString("hex")}`, who, kind })).error;
}
