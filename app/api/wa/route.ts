import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/supabaseAdmin";
import { safeEqual } from "@/lib/server/daraja";
import { allow } from "@/lib/server/tenantView";
import { parseInbound, replyTo, sendWhatsApp, signedByMeta, waConfig } from "@/lib/server/whatsapp";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Meta checks this once when the webhook is added. */
export async function GET(req: NextRequest) {
  const c = waConfig(), q = req.nextUrl.searchParams;
  if (!c || q.get("hub.mode") !== "subscribe" || !safeEqual(q.get("hub.verify_token"), c.verify)) return new NextResponse("Not allowed", { status: 403 });
  return new NextResponse((q.get("hub.challenge") ?? "").replace(/[^\w-]/g, ""), { headers: { "Content-Type": "text/plain" } });
}

export async function POST(req: NextRequest) {
  const c = waConfig(), admin = getAdmin();
  if (!c || !admin) return NextResponse.json({ ok: true });
  const raw = await req.text();
  if (!signedByMeta(raw, req.headers.get("x-hub-signature-256"), c.appSecret)) return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: true }); }
  for (const m of parseInbound(body, c.phoneId).slice(0, 10)) {
    // WhatsApp repeats messages it thinks were missed: the id can only be claimed once.
    const { error } = await admin.from("inbound").insert({ id: `wa-${m.id}`.slice(0, 200), who: m.from, kind: "wa-seen" });
    if (error) continue;
    if (!(await allow(admin, m.from, "wa", 30, 60))) continue;
    let text: string;
    try { text = m.text ? await replyTo(admin, m) : "I can only read text for now. Reply with \"menu\" to see what I can do."; }
    catch { text = "Sorry, something went wrong. Please try again in a few minutes, or call the management."; }
    await sendWhatsApp(c, m.from, text);
  }
  return NextResponse.json({ ok: true });
}
