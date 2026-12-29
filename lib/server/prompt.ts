import type { SupabaseClient } from "@supabase/supabase-js";
import { getMpesaConfig, normalizePhone, stkPush } from "./daraja";
import { Stay } from "./tenantView";
import { monthToSettle } from "./paybill";
import { monthDue } from "../store";

/** Send a tenant an M-Pesa prompt for their own balance, only ever to the phone on their record. */
export async function promptTenant(admin: SupabaseClient, s: Stay, amount: number): Promise<{ ok: boolean; message: string }> {
  const cfg = getMpesaConfig();
  const phone = normalizePhone(s.phone);
  if (!cfg || !phone) return { ok: false, message: "Paying from here is not available. Please pay in the usual way." };
  if (!Number.isInteger(amount) || amount < 1 || amount > Math.min(s.owed, 250_000)) return { ok: false, message: "Choose an amount up to what you owe." };
  const at = monthToSettle(s.months.map((m) => ({ year: m.year, month: m.month, balance: monthDue(m.row) - m.row.paid })), s.now);
  if (!at) return { ok: false, message: "There is nothing to pay yet." };
  const since = new Date(Date.now() - 90_000).toISOString();
  const { data: waiting } = await admin.from("mpesa_requests").select("checkout_id").eq("floor", s.floor).eq("unit", s.unit).eq("status", "pending").gte("created_at", since).limit(1);
  if (waiting?.length) return { ok: false, message: "A prompt is already on your phone. Give it a minute, then try again." };
  try {
    const r = await stkPush(cfg, { phone, amount, reference: `F${s.floor}-${s.unit.replace(/\W+/g, "")}`, description: "Menetekel rent" });
    if (!r.ok || !r.checkoutId) return { ok: false, message: "M-Pesa did not accept the request. Try again in a few minutes." };
    const { error } = await admin.from("mpesa_requests").insert({ checkout_id: r.checkoutId, ...at, floor: s.floor, unit: s.unit, phone, amount, status: "pending", requested_by: null });
    if (error) return { ok: false, message: "Something went wrong. If a prompt appears, cancel it and tell the management." };
    return { ok: true, message: `Check your phone ending ${phone.slice(-3)} and enter your M-Pesa PIN there. Never share your PIN with anyone.` };
  } catch { return { ok: false, message: "M-Pesa could not be reached. Try again in a few minutes." }; }
}
