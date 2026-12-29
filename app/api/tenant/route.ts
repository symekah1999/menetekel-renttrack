import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/supabaseAdmin";
import { getMpesaConfig, normalizePhone } from "@/lib/server/daraja";
import { nairobiDate } from "@/lib/ledger";
import { allow, hashToken, publicStay, readStay } from "@/lib/server/tenantView";
import { promptTenant } from "@/lib/server/prompt";
import { notifyTeam } from "@/lib/server/push";

export const runtime = "nodejs";
const ENDED = { error: "This link is no longer in use. Ask the management for a new one." };

/** Everything a tenant's page does. The link's long secret is the only key, and it opens one tenant's own records. */
export async function POST(req: NextRequest) {
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: "Not available right now." }, { status: 501 });
  const b = (await req.json().catch(() => ({}))) as { token?: string; action?: string; amount?: number; text?: string };
  if (typeof b.token !== "string" || !/^[\w-]{43}$/.test(b.token)) return NextResponse.json(ENDED, { status: 404 });
  const hash = hashToken(b.token);
  const { data: link } = await admin.from("tenant_links").select("id, floor, unit, tenant").eq("token_hash", hash).is("ended_at", null).maybeSingle();
  if (!link) return NextResponse.json(ENDED, { status: 404 });
  const who = `link-${link.id}`;
  if (!(await allow(admin, who, "view", 60, 60))) return NextResponse.json({ error: "Too many tries. Please wait an hour." }, { status: 429 });

  const [, m, year] = nairobiDate().split("/").map(Number);
  let stay;
  try { stay = await readStay(admin, link.floor, link.unit, link.tenant, { year, month: m - 1 }); }
  catch { return NextResponse.json({ error: "The records could not be read. Try again shortly." }, { status: 502 }); }
  if (!stay) return NextResponse.json(ENDED, { status: 404 }); // someone else lives there now

  if (b.action === "pay") {
    if (!(await allow(admin, who, "pay", 5, 60))) return NextResponse.json({ error: "Please wait a while before trying again." }, { status: 429 });
    const r = await promptTenant(admin, stay, Math.round(Number(b.amount)));
    return NextResponse.json(r.ok ? { message: r.message } : { error: r.message }, { status: r.ok ? 200 : 400 });
  }
  if (b.action === "repair") {
    const text = String(b.text ?? "").trim().slice(0, 600);
    if (text.length < 4) return NextResponse.json({ error: "Say what is wrong." }, { status: 400 });
    if (!(await allow(admin, who, "repair", 5, 24 * 60))) return NextResponse.json({ error: "You have reported several today. Please call the management." }, { status: 429 });
    const at = new Date().toISOString();
    const { error } = await admin.from("repairs").insert({ id: randomUUID(), floor: stay.floor, unit: stay.unit, title: text.split("\n")[0].slice(0, 120), detail: text.length > 120 || text.includes("\n") ? text : null, status: "open", source: "tenant", reported_at: at, updated_at: at });
    if (error) return NextResponse.json({ error: "It could not be sent. Please call the management." }, { status: 502 });
    await notifyTeam(admin, { title: "Repair reported", body: `Floor ${stay.floor}, ${stay.unit}: ${text.slice(0, 120)}`, url: "/repairs" });
    return NextResponse.json({ message: "Sent. The management has been told." });
  }
  await admin.from("tenant_links").update({ last_seen: new Date().toISOString() }).eq("id", link.id);
  return NextResponse.json({ ...publicStay(stay), canPay: !!getMpesaConfig() && !!normalizePhone(stay.phone) });
}
