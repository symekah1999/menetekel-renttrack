import type { SupabaseClient } from "@supabase/supabase-js";
import { PROPERTY } from "../config";
import { nairobiDate } from "../ledger";
import { applyLedger, monthDue } from "../store";
import { REMINDERS_OFF, ReminderSettings, kindFor, smsText } from "../reminderPlan";
import { normalizePhone } from "./daraja";
import { readBooks } from "./building";
import { sendSms, smsOn } from "./sms";

export interface Planned { floor: number; unit: string; tenant: string; phone: string | null; balance: number; text: string }

export async function readReminderSettings(admin: SupabaseClient): Promise<ReminderSettings> {
  const { data } = await admin.from("settings").select("value").eq("id", "reminders").maybeSingle();
  return { ...REMINDERS_OFF, ...((data?.value ?? {}) as Partial<ReminderSettings>) };
}

/** Who would be written to, and what it would say. Nothing is sent. */
export async function planReminders(admin: SupabaseClient, kind: string, s: ReminderSettings, now = new Date()): Promise<{ year: number; month: number; list: Planned[] } | null> {
  const books = await readBooks(admin);
  if (!books) return null;
  const [, m, year] = nairobiDate(now).split("/").map(Number);
  const month = m - 1;
  const here = books.months.find((b) => b.year === year && b.month === month);
  const list = applyLedger(here?.data ?? [], books.payments, year, month)
    .map((e) => ({ e, balance: monthDue(e) - e.paid }))
    .filter(({ e, balance }) => !e.vacant && e.tenant.trim() && balance > 0 && !s.skip.includes(`${e.floor}|${e.unit}`))
    .map(({ e, balance }) => ({ floor: e.floor, unit: e.unit, tenant: e.tenant, phone: normalizePhone(e.phone ?? ""), balance, text: smsText(kind, { tenant: e.tenant, floor: e.floor, unit: e.unit, balance, month, paybill: s.paybill }) }));
  return { year, month, list };
}

/** The daily job. Each reminder is claimed in the database first, so a second run can never send it again. */
export async function runReminders(admin: SupabaseClient, now = new Date()): Promise<{ kind: string | null; sent: number; failed: number; why?: string }> {
  const none = (why: string) => ({ kind: null, sent: 0, failed: 0, why });
  if (!smsOn()) return none("SMS is not set up");
  const s = await readReminderSettings(admin);
  if (!s.on) return none("Reminders are switched off");
  const kind = kindFor(Number(nairobiDate(now).split("/")[0]), PROPERTY.dueDay, s);
  if (!kind) return none("Nothing is due today");
  const p = await planReminders(admin, kind, s, now);
  if (!p) return none("The records could not be read");
  let sent = 0, failed = 0;
  for (const x of p.list) {
    if (!x.phone) continue;
    const key = { kind, year: p.year, month: p.month, floor: x.floor, unit: x.unit };
    const { error } = await admin.from("reminders").insert(key);
    if (error) continue; // already claimed, or can't be claimed: do not send
    const r = await sendSms(x.phone, x.text);
    if (r.ok) sent++; else failed++;
    await admin.from("reminders").update({ status: r.ok ? "sent" : "failed", note: r.note || null }).match(key);
  }
  return { kind, sent, failed };
}
