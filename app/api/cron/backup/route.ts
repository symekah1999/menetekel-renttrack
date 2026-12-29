import { NextRequest, NextResponse } from "next/server";
import { getAdmin } from "@/lib/server/supabaseAdmin";
import { fromCron } from "@/lib/server/cron";
import { saveBackup } from "@/lib/server/backup";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!fromCron(req.headers.get("authorization"))) return NextResponse.json({ error: "Not allowed." }, { status: 401 });
  const admin = getAdmin();
  if (!admin) return NextResponse.json({ error: "Server not configured." }, { status: 501 });
  try { return NextResponse.json(await saveBackup(admin)); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Backup failed." }, { status: 500 }); }
}
