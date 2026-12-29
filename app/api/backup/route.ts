import { NextRequest, NextResponse } from "next/server";
import { callerIn } from "@/lib/server/access";
import { BUCKET, saveBackup } from "@/lib/server/backup";

export const runtime = "nodejs";
export const maxDuration = 60;

/** The owner's stored backups. With ?name= it gives a link that works for one minute. */
export async function GET(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner"]);
  if (!who) return NextResponse.json({ error: "Only the owner can see backups." }, { status: 401 });
  const name = req.nextUrl.searchParams.get("name");
  if (name !== null) {
    if (!/^menetekel-\d{4}-\d\d-\d\d\.json$/.test(name)) return NextResponse.json({ error: "Unknown backup." }, { status: 400 });
    const { data, error } = await who.admin.storage.from(BUCKET).createSignedUrl(name, 60, { download: name });
    return error || !data ? NextResponse.json({ error: "That backup could not be opened." }, { status: 404 }) : NextResponse.json({ url: data.signedUrl });
  }
  const { data, error } = await who.admin.storage.from(BUCKET).list("", { limit: 50, sortBy: { column: "name", order: "desc" } });
  if (error) return NextResponse.json({ error: "Run supabase-release-2.sql to switch this on." }, { status: 501 });
  return NextResponse.json({ automatic: !!process.env.CRON_SECRET, files: (data ?? []).filter((f) => f.name.endsWith(".json")).map((f) => ({ name: f.name, bytes: Number(f.metadata?.size ?? 0) })) });
}

/** Make one now. */
export async function POST(req: NextRequest) {
  const who = await callerIn(req.headers.get("authorization"), ["owner"]);
  if (!who) return NextResponse.json({ error: "Only the owner can do this." }, { status: 401 });
  try { return NextResponse.json(await saveBackup(who.admin)); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Backup failed." }, { status: 500 }); }
}
