import { MONTHS, PROPERTY } from "./config";
import type { Entry } from "./store";

export type Tone = "friendly" | "firm";

/** The digits WhatsApp needs, or "" when there is no usable number. */
export function waNumber(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = "254" + d.slice(1);
  else if (d.length === 9) d = "254" + d;
  return /^254\d{9}$/.test(d) ? d : "";
}

export function reminderText(e: Entry, balance: number, earlier: number, month: number, year: number, tone: Tone, beforeDue: boolean): string {
  const name = e.tenant.trim().split(/\s+/)[0] || "tenant";
  const place = `${e.unit}, Floor ${e.floor}`;
  const amount = `KSh ${balance.toLocaleString()}`;
  const old = earlier > 0 ? ` There is also KSh ${earlier.toLocaleString()} from earlier months, making KSh ${(balance + earlier).toLocaleString()} in all.` : "";
  const end = `Thank you, ${PROPERTY.name}.`;
  if (beforeDue) return `Hello ${name}, a reminder that your ${MONTHS[month]} rent for ${place} is ${amount}, due by the ${PROPERTY.dueDay}th.${old} You can pay by ${PROPERTY.paymentMode}. ${end}`;
  if (tone === "firm") return `Hello ${name}, your ${MONTHS[month]} ${year} balance for ${place} is ${amount}, and it was due on the ${PROPERTY.dueDay}th.${old} Please pay it by ${PROPERTY.paymentMode} today, or reply to agree a date. ${end}`;
  return `Hello ${name}, your ${MONTHS[month]} ${year} balance for ${place} is ${amount}.${old} Please pay by ${PROPERTY.paymentMode} when you can. If you have already paid, send me the receipt number. ${end}`;
}

export const waUrl = (phone: string, text: string) => `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
