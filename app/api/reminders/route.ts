import { NextRequest, NextResponse } from "next/server";
import { callerIn } from "@/lib/server/access";
import { normalizePhone } from "@/lib/server/daraja";
import { planReminders, readReminderSettings } from "@/lib/server/reminders";
import { sendSms, smsOn } from "@/lib/server/sms";
import { allow } from "@/lib/server/tenantView";

export const runtime = "nodejs";

/** See exactly who would be written to and what it would say. Sends nothing. */
export async function GET(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner", "member"]);
  if (!who) return NextResponse.json({ error: "Sign in as a manager first." }, { status: 401 });
  const s = await readReminderSettings(who.admin);
  const kind = req.nextUrl.searchParams.get("kind") ?? "before";
  if (!/^(before|day|after\d{1,2})$/.test(kind)) return NextResponse.json({ error: "Unknown reminder." }, { status: 400 });
  const p = await planReminders(who.admin, kind, s);
  const { data: log, error } = await who.admin.from("reminders").select("kind, floor, unit, status, note, at").order("id", { ascending: false }).limit(20);
  return p ? NextResponse.json({ sms: smsOn(), cron: !!process.env.CRON_SECRET, ready: !error, list: p.list.map((x) => ({ floor: x.floor, unit: x.unit, tenant: x.tenant, reachable: !!x.phone, text: x.text })), log: log ?? [] }) : NextResponse.json({ error: "The records could not be read." }, { status: 502 });
}

/** One test message to a number you type, so you see it arrive before any tenant does. */
export async function POST(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner", "member"]);
  if (!who) return NextResponse.json({ error: "Sign in as a manager first." }, { status: 401 });
  if (!smsOn()) return NextResponse.json({ error: "SMS is not set up yet." }, { status: 501 });
  const { to } = (await req.json().catch(() => ({}))) as { to?: string };
  const phone = normalizePhone(String(to ?? ""));
  if (!phone) return NextResponse.json({ error: "Enter a Kenyan mobile number." }, { status: 400 });
  if (!(await allow(who.admin, who.id, "sms-test", 5, 60))) return NextResponse.json({ error: "Wait a while before sending more tests." }, { status: 429 });
  const r = await sendSms(phone, "This is a test from Menetekel RentTrack. SMS reminders are working.");
  return r.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: `It was not sent: ${r.note}` }, { status: 502 });
}
