import { NextRequest, NextResponse } from "next/server";
import { callerIn } from "@/lib/server/access";
import { FLOORS, unitsForFloor } from "@/lib/config";
import { recordPaybill } from "@/lib/server/paybill";

export const runtime = "nodejs";

/** A manager says which unit and month a Paybill payment was for, or that it wasn't rent. */
export async function POST(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner", "member"]);
  if (!who) return NextResponse.json({ error: "Sign in as a manager first." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { transId?: string; ignore?: boolean; floor?: number; unit?: string; year?: number; month?: number };
  const { data: p } = await who.admin.from("paybill").select("*").eq("trans_id", String(b.transId ?? "")).in("status", ["new", "waiting"]).maybeSingle();
  if (!p) return NextResponse.json({ error: "That payment has already been dealt with." }, { status: 409 });
  if (b.ignore === true) {
    await who.admin.from("paybill").update({ status: "ignored", handled_by: who.id }).eq("trans_id", p.trans_id);
    return NextResponse.json({ ok: true });
  }
  if (!FLOORS.includes(b.floor as number) || !unitsForFloor(b.floor as number).some((u) => u.label === b.unit) || !Number.isInteger(b.month) || b.month! < 0 || b.month! > 11 || !Number.isInteger(b.year)) return NextResponse.json({ error: "Choose a unit and a month." }, { status: 400 });
  const { data: m } = await who.admin.from("months").select("year").eq("year", b.year!).eq("month", b.month!).maybeSingle();
  if (!m) return NextResponse.json({ error: "Open that month first." }, { status: 400 });
  const r = await recordPaybill(who.admin, { transId: p.trans_id, amount: p.amount, account: p.account, payer: p.payer, paidOn: p.paid_on }, b.floor!, b.unit!, { year: b.year!, month: b.month! }, who.id);
  return r === "failed" ? NextResponse.json({ error: "It could not be saved. Try again." }, { status: 502 }) : NextResponse.json({ ok: true, already: r === "already" });
}
