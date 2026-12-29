import { randomUUID } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { accountFor, parseAccount } from "../account";
import { MONTHS } from "../config";
import { applyLedger, monthDue } from "../store";
import { nairobiDate } from "../ledger";
import { formatDarajaDate } from "./stkCallback";
import { recordStkPayment, PendingRequest } from "./recordPayment";
import { readBooks } from "./building";
import { notifyTeam } from "./push";

export interface PaybillNotice { transId: string; amount: number; account: string; payer: string; paidOn: string }

export function parseNotice(body: unknown): PaybillNotice | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const transId = String(b.TransID ?? "").trim().toUpperCase();
  const amount = Math.round(Number(b.TransAmount));
  if (!/^[A-Z0-9]{6,40}$/.test(transId) || !Number.isFinite(amount) || amount < 1 || amount > 10_000_000) return null;
  const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, n);
  return {
    transId, amount, account: clean(b.BillRefNumber, 60),
    payer: clean([b.FirstName, b.MiddleName, b.LastName].filter(Boolean).join(" "), 80),
    paidOn: formatDarajaDate(b.TransTime as string) ?? nairobiDate(),
  };
}

/**
 * Which month a payment settles: this month if the unit owes for it, else the
 * oldest month it still owes, else the latest opened month (as credit).
 * Null when nothing has been opened, so a person must decide.
 */
export function monthToSettle(open: { year: number; month: number; balance: number }[], now: { year: number; month: number }): { year: number; month: number } | null {
  const at = (x: { year: number; month: number }) => x.year * 12 + x.month;
  const list = open.filter((x) => at(x) <= at(now)).sort((a, b) => at(a) - at(b));
  if (!list.length) return null;
  const here = list.find((x) => at(x) === at(now));
  const pick = here && here.balance > 0 ? here : list.find((x) => x.balance > 0) ?? list[list.length - 1];
  return { year: pick.year, month: pick.month };
}

async function settleInto(admin: SupabaseClient, floor: number, unit: string, now: Date) {
  const books = await readBooks(admin);
  if (!books) return null;
  const [, m, y] = nairobiDate(now).split("/").map(Number);
  const open = books.months.flatMap((b) => {
    const e = applyLedger(b.data.filter((r) => r.floor === floor && r.unit === unit), books.payments, b.year, b.month)[0];
    return e ? [{ year: b.year, month: b.month, balance: monthDue(e) - e.paid, tenant: e.tenant }] : [];
  });
  const at = monthToSettle(open, { year: y, month: m - 1 });
  return at && { ...at, tenant: open.find((o) => o.year === at.year && o.month === at.month)?.tenant ?? "" };
}

/** Put a Paybill payment on a unit. The ledger's one-row-per-receipt rule makes a repeat harmless. */
export async function recordPaybill(admin: SupabaseClient, n: PaybillNotice, floor: number, unit: string, at: { year: number; month: number }, by: string | null): Promise<"recorded" | "already" | "failed"> {
  const id = randomUUID();
  const { error } = await admin.from("payments").insert({
    id, year: at.year, month: at.month, floor, unit, amount: n.amount, receipt: n.transId, source: "c2b",
    paid_on: n.paidOn, note: n.payer ? `From ${n.payer}` : null, created_by: by, created_at: new Date().toISOString(),
  });
  if (error && error.code !== "23505") return "failed";
  await admin.from("paybill").update({ status: "recorded", payment_id: error ? null : id, handled_by: by, note: error ? "Already in the ledger" : null }).eq("trans_id", n.transId);
  return error ? "already" : "recorded";
}

/** Everything that happens when Safaricom reports a payment. Safe to run twice for the same one. */
export async function handleNotice(admin: SupabaseClient, n: PaybillNotice, now = new Date()): Promise<string> {
  // Write it down before anything else, so no payment can be lost.
  const { error } = await admin.from("paybill").insert({ trans_id: n.transId, amount: n.amount, account: n.account, payer: n.payer, paid_on: n.paidOn });
  if (error && error.code !== "23505") throw new Error(error.message);
  if (error) {
    const { data } = await admin.from("paybill").select("status").eq("trans_id", n.transId).maybeSingle();
    if (data?.status !== "new") return "seen"; // 'new' means an earlier try stopped half way: finish it
  }
  const unit = parseAccount(n.account);

  // A prompt sent from the app also arrives here. Finish that prompt instead of recording the money twice.
  if (unit) {
    const since = new Date(now.getTime() - 15 * 60_000).toISOString();
    const { data: asked } = await admin.from("mpesa_requests").select("*").eq("floor", unit.floor).eq("unit", unit.unit).eq("amount", n.amount).gte("created_at", since).order("created_at", { ascending: false }).limit(5);
    const mine = (asked ?? []).find((r) => r.receipt === n.transId) ?? (asked ?? []).find((r) => !r.receipt && r.status !== "failed");
    if (mine) {
      const r = await recordStkPayment(admin, mine as PendingRequest, { amount: n.amount, receipt: n.transId, paidOn: n.paidOn });
      if (r.ok) {
        await admin.from("mpesa_requests").update({ status: "success", receipt: n.transId, result_desc: "Payment received and recorded" }).eq("checkout_id", mine.checkout_id);
        await admin.from("paybill").update({ status: "recorded", note: "Paid from a prompt" }).eq("trans_id", n.transId);
        return "prompt";
      }
    }
  }
  const at = unit ? await settleInto(admin, unit.floor, unit.unit, now) : null;
  if (unit && at) {
    const r = await recordPaybill(admin, n, unit.floor, unit.unit, at, null);
    if (r === "recorded") await notifyTeam(admin, { title: `KSh ${n.amount.toLocaleString("en-US")} received`, body: `${at.tenant || "Tenant"}, Floor ${unit.floor}, ${unit.unit}, for ${MONTHS[at.month]}. Receipt ${n.transId}.`, url: `/collect?month=${at.month}&floor=${unit.floor}&unit=${encodeURIComponent(unit.unit)}` });
    if (r !== "failed") return r;
  }
  await admin.from("paybill").update({ status: "waiting" }).eq("trans_id", n.transId).eq("status", "new");
  await notifyTeam(admin, { title: `KSh ${n.amount.toLocaleString("en-US")} needs a unit`, body: `Paid to the Paybill with account "${n.account || "blank"}". Choose the unit in Collect rent.`, url: "/collect" }, true);
  return "waiting";
}
export { accountFor };
