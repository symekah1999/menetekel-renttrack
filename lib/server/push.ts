import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";

export const pushOn = () => !!(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());

/** Only the browsers' own push services: a made-up address must never make the server call it. */
export function knownPushHost(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && !u.port && [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/].some((r) => r.test(u.hostname));
  } catch { return false; }
}

/** Alert everyone who asked and is still allowed. Never throws: a payment matters more than its alert. */
export async function notifyTeam(admin: SupabaseClient, msg: { title: string; body: string; url: string }, managersOnly = false): Promise<void> {
  if (!pushOn()) return;
  try {
    setVapidDetails(process.env.VAPID_SUBJECT?.trim() || "https://menetekel-renttrack.vercel.app", process.env.VAPID_PUBLIC_KEY!.trim(), process.env.VAPID_PRIVATE_KEY!.trim());
    const { data: people } = await admin.from("profiles").select("id, role").eq("approved", true);
    const ok = new Set((people ?? []).filter((p) => !managersOnly || p.role !== "caretaker").map((p) => p.id as string));
    const { data: subs } = await admin.from("push_subs").select("endpoint, keys, who").limit(100);
    await Promise.all((subs ?? []).filter((s) => ok.has(s.who as string) && knownPushHost(String(s.endpoint))).map(async (s) => {
      try { await sendNotification({ endpoint: s.endpoint as string, keys: s.keys as { p256dh: string; auth: string } }, JSON.stringify(msg), { TTL: 86_400, timeout: 5000 }); }
      catch (e) { const code = (e as { statusCode?: number }).statusCode; if (code === 404 || code === 410) await admin.from("push_subs").delete().eq("endpoint", s.endpoint); }
    }));
  } catch { /* alerts are a courtesy */ }
}
