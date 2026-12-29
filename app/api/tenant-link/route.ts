import { NextRequest, NextResponse } from "next/server";
import { callerIn } from "@/lib/server/access";
import { nairobiDate } from "@/lib/ledger";
import { hashToken, newToken, readStay } from "@/lib/server/tenantView";

export const runtime = "nodejs";

/** Make (or end) a tenant's private link. Making a new one ends the old one. Managers only. */
export async function POST(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner", "member"]);
  if (!who) return NextResponse.json({ error: "Sign in as a manager first." }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { floor?: number; unit?: string; tenant?: string; end?: boolean };
  if (typeof b.floor !== "number" || typeof b.unit !== "string" || typeof b.tenant !== "string" || !b.tenant.trim()) return NextResponse.json({ error: "Save the tenant's name first." }, { status: 400 });
  const { error } = await who.admin.from("tenant_links").update({ ended_at: new Date().toISOString() }).eq("floor", b.floor).eq("unit", b.unit).is("ended_at", null);
  if (error) return NextResponse.json({ error: "Run supabase-release-3.sql to switch this on." }, { status: 501 });
  if (b.end) return NextResponse.json({ ok: true });
  const [, m, year] = nairobiDate().split("/").map(Number);
  const stay = await readStay(who.admin, b.floor, b.unit, b.tenant, { year, month: m - 1 }).catch(() => null);
  if (!stay) return NextResponse.json({ error: "The saved records don't show this tenant in the unit yet. Save the details, wait for “Saved to cloud”, then try again." }, { status: 400 });
  const token = newToken();
  const { error: e } = await who.admin.from("tenant_links").insert({ token_hash: hashToken(token), floor: b.floor, unit: b.unit, tenant: stay.tenant, created_by: who.id });
  return e ? NextResponse.json({ error: "The link could not be made. Try again." }, { status: 502 }) : NextResponse.json({ token });
}
