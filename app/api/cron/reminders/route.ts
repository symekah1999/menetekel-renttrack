import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/supabaseAdmin";
import { fromCron } from "@/lib/server/cron";
import { runReminders } from "@/lib/server/reminders";
import { notifyTeam } from "@/lib/server/push";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!fromCron(req.headers.get("authorization"))) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: "Server not configured." }, { status: 501 });
  const r = await runReminders(admin);
  if (r.sent + r.failed > 0) await notifyTeam(admin, { title: `${r.sent} reminder${r.sent === 1 ? "" : "s"} sent`, body: r.failed ? `${r.failed} could not be sent. See Settings, Automatic reminders.` : "All sent by SMS this morning.", url: "/settings" }, true);
  return NextResponse.json(r);
}
