import { NextRequest, NextResponse } from "next/server";
import { callerIn } from "@/lib/server/access";
import { getMpesaConfig, getToken } from "@/lib/server/daraja";

export const runtime = "nodejs";

/** Ask Safaricom to report this Paybill's payments to the app. Usually needed once. Owner only. */
export async function POST(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner"]);
  if (!who) return NextResponse.json({ error: "Only the owner can do this." }, { status: 401 });
  const cfg = getMpesaConfig();
  if (!cfg) return NextResponse.json({ error: "Add the MPESA_* settings in Vercel first." }, { status: 501 });
  if (!/^[A-Za-z0-9_-]{16,}$/.test(cfg.callbackSecret) || /mpesa|safaricom|exe|exec|cme|cmd|sql|query/i.test(cfg.callbackSecret)) return NextResponse.json({ error: "MPESA_CALLBACK_SECRET must be at least 16 letters and digits, with no spaces or symbols." }, { status: 400 });
  // The table must exist first, or payments would have nowhere to go.
  const { error } = await who.admin.from("paybill").select("trans_id", { count: "exact", head: true });
  if (error) return NextResponse.json({ error: "Run supabase-release-3.sql first." }, { status: 501 });
  const url = `${cfg.callbackBase}/api/pay/in/${cfg.callbackSecret}`;
  try {
    const res = await fetch(`${cfg.base}/mpesa/c2b/v2/registerurl`, { method: "POST", cache: "no-store", headers: { Authorization: `Bearer ${await getToken(cfg)}`, "Content-Type": "application/json" }, body: JSON.stringify({ ShortCode: cfg.shortcode, ResponseType: "Completed", ConfirmationURL: url, ValidationURL: url }) });
    const j = (await res.json().catch(() => ({}))) as { ResponseCode?: string; ResponseDescription?: string; errorMessage?: string };
    if (res.ok && /^0+$/.test(String(j.ResponseCode ?? ""))) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: `Safaricom said: ${(j.errorMessage ?? j.ResponseDescription ?? `error ${res.status}`).slice(0, 200)}` }, { status: 502 });
  } catch { return NextResponse.json({ error: "Safaricom could not be reached." }, { status: 502 }); }
}
