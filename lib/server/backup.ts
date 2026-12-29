import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAll } from "../fetchAll";
import { expenseFromRow } from "../expenses";
import { readBooks } from "./building";

export const BUCKET = "backups";
export const KEEP = 12;

/**
 * Everything in one file, in the same shape Settings > Export backup makes, so
 * it can be put back with Import backup. Throws rather than save half a backup.
 */
export async function makeBackup(admin: SupabaseClient, now = new Date()): Promise<string> {
  const books = await readBooks(admin);
  if (!books) throw new Error("The records could not be read in full.");
  const data: Record<string, string> = {};
  for (const m of books.months) data[`menetekel:${m.year}:${m.month}`] = JSON.stringify(m.data);
  const byYear = <T extends { year: number }>(kind: string, list: T[]) => {
    for (const y of new Set(list.map((x) => x.year))) data[`menetekel:${kind}:${y}`] = JSON.stringify(list.filter((x) => x.year === y));
  };
  byYear("payments", books.payments);
  const ex = await fetchAll((a, b) => admin.from("expenses").select("*").order("created_at").order("id").range(a, b));
  if (!ex) throw new Error("The expenses could not be read.");
  byYear("expenses", ex.map(expenseFromRow));
  // Newer lists are kept as the database has them, photos left out to keep the file small.
  const extra: Record<string, unknown> = {};
  for (const [t, cols] of [["repairs", "id, floor, unit, title, detail, urgent, status, cost, expense_id, source, reported_at, done_at"], ["meter_readings", "id, year, month, floor, unit, prev, now, charge, created_at"], ["moveouts", "*"], ["settings", "*"]] as const) {
    const r = await fetchAll((a, b) => admin.from(t).select(cols).order("id").range(a, b) as never);
    if (!r) throw new Error(`${t} could not be read.`);
    extra[t] = r;
  }
  return JSON.stringify({ app: "menetekel-renttrack", version: 6, exportedAt: now.toISOString(), automatic: true, data, extra });
}

export async function saveBackup(admin: SupabaseClient, now = new Date()): Promise<{ name: string; bytes: number }> {
  const body = await makeBackup(admin, now);
  const name = `menetekel-${now.toISOString().slice(0, 10)}.json`;
  const { error } = await admin.storage.from(BUCKET).upload(name, body, { contentType: "application/json", upsert: true });
  if (error) throw new Error(error.message);
  // Only after a good one is stored: keep the newest twelve.
  const { data: files } = await admin.storage.from(BUCKET).list("", { limit: 200, sortBy: { column: "name", order: "desc" } });
  const old = (files ?? []).filter((f) => /^menetekel-\d{4}-\d\d-\d\d\.json$/.test(f.name)).map((f) => f.name).sort().reverse().slice(KEEP);
  if (old.length) await admin.storage.from(BUCKET).remove(old);
  return { name, bytes: body.length };
}
