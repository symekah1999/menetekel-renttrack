import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "../fetchAll";
import { Payment, fromRow, nairobiDate } from "../ledger";
import { EffEntry, Entry, FIRST_YEAR, applyLedger } from "../store";
import { unitState } from "../status";
import { buildFacts, Facts } from "../facts";

const parts = (now: Date) => { const [, m, y] = nairobiDate(now).split("/").map(Number); return { year: y, month: m - 1 }; };

/** Every month and payment, straight from the database. Null if either can't be read in full. */
export async function readBooks(admin: SupabaseClient): Promise<{ months: { year: number; month: number; data: Entry[] }[]; payments: Payment[] } | null> {
  const months = await fetchAll((a, b) => admin.from("months").select("year, month, data").order("year").order("month").range(a, b));
  const payments = await fetchAll((a, b) => admin.from("payments").select("*").order("created_at").order("id").range(a, b));
  if (!months || !payments) return null;
  return { months: months.map((m) => ({ year: Number(m.year), month: Number(m.month), data: (m.data ?? []) as Entry[] })), payments: payments.map(fromRow) };
}

/** The figures for the current month, as of now in Nairobi. */
export async function readFacts(admin: SupabaseClient, now = new Date()): Promise<Facts | null> {
  const books = await readBooks(admin);
  if (!books) return null;
  const { year, month } = parts(now);
  const eff = (y: number, m: number): EffEntry[] | null => {
    const r = books.months.find((x) => x.year === y && x.month === m);
    return r ? applyLedger(r.data.map((e) => ({ ...e, rent: Number(e.rent) || 0, water: Number(e.water) || 0, paid: Number(e.paid) || 0, receipt: e.receipt ?? "" })), books.payments, y, m) : null;
  };
  const opening = new Map<string, number>();
  for (let y = FIRST_YEAR; y < year; y++) for (let m = 0; m < 12; m++) for (const e of eff(y, m) ?? []) {
    const k = `${e.floor}|${e.unit}`;
    opening.set(k, (opening.get(k) ?? 0) + unitState(e, true).balance);
  }
  const { data: ex } = await admin.from("expenses").select("month, amount").eq("year", year).limit(1000);
  const spent = new Map<number, number>();
  for (const e of ex ?? []) spent.set(Number(e.month), (spent.get(Number(e.month)) ?? 0) + Number(e.amount));
  const { data: rp } = await admin.from("repairs").select("floor, unit, title, status, urgent, reported_at").neq("status", "done").limit(50);
  return buildFacts({
    year, month, now, opening, rows: Array.from({ length: 12 }, (_, m) => (m <= month ? eff(year, m) : null)),
    spent: [...spent].sort((a, b) => a[0] - b[0]).map(([m, amount]) => ({ month: m, amount })),
    repairs: (rp ?? []).map((r) => ({ where: r.unit === "Shared areas" ? "Shared areas" : `Floor ${r.floor}, ${r.unit}`, title: String(r.title), status: String(r.status), urgent: !!r.urgent, days: Math.floor((now.getTime() - Date.parse(String(r.reported_at))) / 86_400_000) })),
  });
}
