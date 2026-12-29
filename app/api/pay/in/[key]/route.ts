import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/supabaseAdmin";
import { getMpesaConfig, safeEqual } from "@/lib/server/daraja";
import { clientIp, ipAllowed, parseAllowlist } from "@/lib/server/limits";
import { handleNotice, parseNotice } from "@/lib/server/paybill";

export const runtime = "nodejs";
export const maxDuration = 30;
const ACK = { ResultCode: 0, ResultDesc: "Accepted" };

/**
 * Safaricom reports each Paybill payment here. The path has no "mpesa" in it
 * because Safaricom refuses addresses that do, and ends in our secret because
 * these messages are not signed. A payment is always accepted: the money has
 * already moved, so anything we can't place waits for a person.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ key: string }> }) {
  const { key } = await ctx.params;
  const cfg = getMpesaConfig(), admin = getAdmin();
  if (!cfg || !admin || !safeEqual(key, cfg.callbackSecret) || !ipAllowed(clientIp(req.headers), parseAllowlist(process.env.MPESA_CALLBACK_ALLOWED_IPS))) return NextResponse.json(ACK);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json(ACK); }
  if (String(body.BusinessShortCode ?? "") !== cfg.shortcode && String(body.BusinessShortCode ?? "") !== cfg.partyB) return NextResponse.json(ACK);
  const n = parseNotice(body);
  if (!n) return NextResponse.json(ACK);
  try { await handleNotice(admin, n); }
  catch { return NextResponse.json({ ResultCode: 1, ResultDesc: "Try again" }, { status: 503 }); } // not written down: let Safaricom retry
  return NextResponse.json(ACK);
}
