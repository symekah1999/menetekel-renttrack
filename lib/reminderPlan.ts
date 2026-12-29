import { MONTHS, PROPERTY } from "./config";
import { accountFor } from "./account";

export interface ReminderSettings { on: boolean; before: number; onDay: boolean; after: number[]; paybill: string; skip: string[] }
export const REMINDERS_OFF: ReminderSettings = { on: false, before: 2, onDay: false, after: [2, 9], paybill: "", skip: [] };

/** Which reminder, if any, goes out on this day of the month. */
export function kindFor(day: number, dueDay: number, s: ReminderSettings): string | null {
  if (s.before > 0 && day === dueDay - s.before) return "before";
  if (s.onDay && day === dueDay) return "day";
  return s.after.includes(day - dueDay) && day > dueDay ? `after${day - dueDay}` : null;
}

/** Plain letters only, so a message stays one or two cheap SMS parts. */
export function smsText(kind: string, x: { tenant: string; floor: number; unit: string; balance: number; month: number; paybill: string }): string {
  const name = x.tenant.trim().split(/\s+/)[0]?.replace(/[^\p{L}'-]/gu, "") || "tenant";
  const amt = `KSh ${x.balance.toLocaleString("en-US")}`, home = `Floor ${x.floor} ${x.unit}`;
  const pay = x.paybill ? ` Paybill ${x.paybill}, account ${accountFor(x.floor, x.unit)}.` : "";
  const body = kind === "before" ? `Hello ${name}, ${MONTHS[x.month]} rent for ${home} is ${amt}, due by the ${PROPERTY.dueDay}th.`
    : kind === "day" ? `Hello ${name}, ${MONTHS[x.month]} rent for ${home}, ${amt}, is due today.`
      : `Hello ${name}, ${amt} for ${home} was due on ${PROPERTY.dueDay} ${MONTHS[x.month]}. Please pay or call us to agree a date.`;
  return `${body}${pay} If you have paid, please ignore this. ${PROPERTY.name}`.normalize("NFKD").replace(/[^\x20-\x7e]/g, "");
}
