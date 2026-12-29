import { NextRequest, NextResponse } from "next/server";
import { callerIn } from "@/lib/server/access";
import { knownPushHost, pushOn } from "@/lib/server/push";

export const runtime = "nodejs";

export async function GET() { return NextResponse.json({ key: pushOn() ? process.env.VAPID_PUBLIC_KEY!.trim() : null }); }

/** This phone wants alerts. */
export async function POST(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner", "member", "caretaker"]);
  if (!who) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string; keys?: { p256dh?: string; auth?: string }; test?: boolean };
  if (typeof b.endpoint !== "string" || b.endpoint.length > 1000 || !knownPushHost(b.endpoint) || !/^[\w-]{20,200}$/.test(b.keys?.p256dh ?? "") || !/^[\w-]{10,100}$/.test(b.keys?.auth ?? "")) return NextResponse.json({ error: "This browser's alerts are not supported." }, { status: 400 });
  const { error } = await who.admin.from("push_subs").upsert({ endpoint: b.endpoint, keys: { p256dh: b.keys!.p256dh, auth: b.keys!.auth }, who: who.id }, { onConflict: "endpoint" });
  if (error) return NextResponse.json({ error: "Run supabase-release-3.sql to switch this on." }, { status: 501 });
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner", "member", "caretaker"]);
  if (!who) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { endpoint?: string };
  await who.admin.from("push_subs").delete().eq("endpoint", String(b.endpoint ?? "")).eq("who", who.id);
  return NextResponse.json({ ok: true });
}
