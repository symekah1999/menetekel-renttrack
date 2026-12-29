import { createHmac, randomUUID } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MONTHS, PROPERTY } from "../config";
import { accountFor } from "../account";
import { nairobiDate } from "../ledger";
import { monthDue } from "../store";
import { normalizePhone, safeEqual } from "./daraja";
import { Stay, allow, staysByPhone } from "./tenantView";
import { promptTenant } from "./prompt";
import { notifyTeam } from "./push";

export function waConfig() {
  const e = process.env;
  const c = { token: e.WHATSAPP_TOKEN?.trim(), phoneId: e.WHATSAPP_PHONE_ID?.trim(), appSecret: e.WHATSAPP_APP_SECRET?.trim(), verify: e.WHATSAPP_VERIFY_TOKEN?.trim(), version: e.WHATSAPP_API_VERSION?.trim() || "v24.0" };
  return c.token && c.phoneId && c.appSecret && c.verify ? (c as { [K in keyof typeof c]: string }) : null;
}
/** WhatsApp signs every message it sends us. Anything unsigned is ignored. */
export const signedByMeta = (raw: string, header: string | null, secret: string) => safeEqual(header, `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`);

export interface Inbound { id: string; from: string; text: string }
export function parseInbound(body: unknown, phoneId: string): Inbound[] {
  const out: Inbound[] = [];
  for (const e of ((body as { entry?: unknown[] })?.entry ?? []) as { changes?: { value?: { metadata?: { phone_number_id?: string }; messages?: { id?: string; from?: string; type?: string; text?: { body?: string } }[] } }[] }[]) {
    for (const c of e.changes ?? []) {
      if (c.value?.metadata?.phone_number_id !== phoneId) continue;
      for (const m of c.value.messages ?? []) if (m.id && m.from) out.push({ id: m.id, from: m.from, text: m.type === "text" ? (m.text?.body ?? "").slice(0, 1000) : "" });
    }
  }
  return out;
}

export type Intent = { kind: "balance" | "receipts" | "pay" | "menu" | "how" | "person" } | { kind: "repair"; text: string };
/** English and Swahili, by number or by word. */
export function intentOf(raw: string): Intent {
  const t = raw.trim().toLowerCase();
  const rep = raw.trim().match(/^(?:3|repair|repairs|fix|tatizo|rekebisha)\b[\s:.,-]*([\s\S]*)$/i);
  if (rep) return rep[1].trim() ? { kind: "repair", text: rep[1].trim().slice(0, 600) } : { kind: "how" };
  if (/^1\b|balance|owe|salio|deni|bakaa/.test(t)) return { kind: "balance" };
  if (/^2\b|receipt|risiti|payments?\b/.test(t)) return { kind: "receipts" };
  if (/^4\b|^pay\b|^lipa\b/.test(t)) return { kind: "pay" };
  if (/^5\b|human|person|manager|call|piga/.test(t)) return { kind: "person" };
  return { kind: "menu" };
}

const ksh = (n: number) => `KSh ${n.toLocaleString("en-US")}`;
const MENU = "Reply with a number:\n1. My balance\n2. My payments\n3. Report a repair\n4. Pay now with M-Pesa\n5. Talk to the management";

export async function replyTo(admin: SupabaseClient, m: Inbound, now = new Date()): Promise<string> {
  const phone = normalizePhone(m.from);
  const [, mo, year] = nairobiDate(now).split("/").map(Number);
  const stays = phone ? await staysByPhone(admin, phone, { year, month: mo - 1 }, normalizePhone) : [];
  if (!stays.length) return `Hello, this is the ${PROPERTY.name} assistant. This number is not on our records, so I can't share any details here. If you live with us, ask the management to add your number.`;
  const home = (s: Stay) => `Floor ${s.floor}, ${s.unit}`;
  const name = stays[0].tenant.trim().split(/\s+/)[0];
  const want = intentOf(m.text);

  if (want.kind === "balance") {
    return stays.map((s) => {
      const top = s.months[0], b = monthDue(top.row) - top.row.paid;
      return `${home(s)}\n${MONTHS[top.month]} ${top.year}: rent ${ksh(top.row.rent)}${top.row.water ? `, water ${ksh(top.row.water)}` : ""}, paid ${ksh(top.row.paid)}.\n${s.owed > 0 ? `You owe ${ksh(s.owed)}${s.owed > b ? ", earlier months included" : ""}.` : s.owed < 0 ? `You are ${ksh(-s.owed)} ahead.` : "You are fully paid. Thank you."}${s.owed > 0 ? `\nReply 4 to pay now. Your account number is ${accountFor(s.floor, s.unit)}.` : ""}`;
    }).join("\n\n");
  }
  if (want.kind === "receipts") {
    return stays.map((s) => { const r = s.months.flatMap((x) => x.receipts.map((p) => ({ ...p, for: MONTHS[x.month] }))).slice(0, 6); return `${home(s)}\n${r.length ? r.map((p) => `${p.on}: ${ksh(p.amount)} for ${p.for}${p.receipt ? ` (${p.receipt})` : ""}`).join("\n") : "No payments recorded yet."}`; }).join("\n\n");
  }
  if (want.kind === "how") return "Write 3 followed by the problem, for example:\n3 The kitchen tap is leaking";
  if (want.kind === "repair") {
    if (!(await allow(admin, phone!, "wa-repair", 5, 24 * 60))) return "You have reported several repairs today. Please call the management about anything else.";
    const s = stays[0], at = now.toISOString(), id = randomUUID();
    const urgent = /\b(urgent|flood|fire|smoke|gas|sparks?|shock|burst|emergency|haraka|moto|hatari)\b/i.test(want.text);
    const { error } = await admin.from("repairs").insert({ id, floor: s.floor, unit: s.unit, title: want.text.split("\n")[0].slice(0, 120), detail: want.text.length > 120 || want.text.includes("\n") ? want.text : null, urgent, status: "open", source: "whatsapp", reported_at: at, updated_at: at });
    if (error) return "Sorry, that could not be saved. Please call the management.";
    await notifyTeam(admin, { title: urgent ? "Urgent repair reported" : "Repair reported", body: `${home(s)}: ${want.text.slice(0, 120)}`, url: "/repairs" });
    return `Thank you ${name}. The repair for ${home(s)} has been reported to the management.${urgent ? " If anyone is in danger, call for help now and don't wait for a reply here." : ""}${stays.length > 1 ? ` If it is for another unit, please say so to the management.` : ""}`;
  }
  if (want.kind === "pay") {
    const s = stays.find((x) => x.owed > 0);
    if (!s) return "You are fully paid. Thank you.";
    if (!(await allow(admin, phone!, "wa-pay", 5, 60))) return "Please wait a while before asking for another prompt.";
    const r = await promptTenant(admin, s, Math.min(s.owed, 250_000));
    return `${home(s)}, ${ksh(s.owed)}: ${r.message}`;
  }
  if (want.kind === "person") {
    if (await allow(admin, phone!, "wa-person", 3, 24 * 60)) await notifyTeam(admin, { title: "A tenant would like to talk", body: `${stays[0].tenant}, ${home(stays[0])}, wrote on WhatsApp.`, url: `/collect?floor=${stays[0].floor}&unit=${encodeURIComponent(stays[0].unit)}` });
    return "I have told the management. They will get back to you.";
  }
  return `Hello ${name}, this is the ${PROPERTY.name} assistant, an automatic service.\n${MENU}`;
}

export async function sendWhatsApp(c: NonNullable<ReturnType<typeof waConfig>>, to: string, text: string): Promise<boolean> {
  try {
    const res = await fetch(`https://graph.facebook.com/${c.version}/${c.phoneId}/messages`, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text.slice(0, 4000) } }) });
    return res.ok;
  } catch { return false; }
}
