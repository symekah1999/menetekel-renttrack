/** Sends SMS through Africa's Talking. Off until its username and key are set. */
export const smsOn = () => !!(process.env.AT_USERNAME?.trim() && process.env.AT_API_KEY?.trim());

export async function sendSms(to: string, message: string): Promise<{ ok: boolean; note: string }> {
  const username = process.env.AT_USERNAME!.trim();
  const host = username === "sandbox" ? "https://api.sandbox.africastalking.com" : "https://api.africastalking.com";
  const body = new URLSearchParams({ username, to: `+${to}`, message });
  if (process.env.AT_SENDER?.trim()) body.set("from", process.env.AT_SENDER.trim());
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15_000);
  try {
    const res = await fetch(`${host}/version1/messaging`, { method: "POST", signal: ctl.signal, cache: "no-store", headers: { apiKey: process.env.AT_API_KEY!.trim(), Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body });
    const j = (await res.json().catch(() => null)) as { SMSMessageData?: { Recipients?: { statusCode?: number; status?: string }[]; Message?: string } } | null;
    const r = j?.SMSMessageData?.Recipients?.[0];
    if (res.ok && r && [100, 101, 102].includes(Number(r.statusCode))) return { ok: true, note: "" };
    return { ok: false, note: (r?.status ?? j?.SMSMessageData?.Message ?? `Error ${res.status}`).slice(0, 120) };
  } catch { return { ok: false, note: "Could not reach the SMS service" }; }
  finally { clearTimeout(t); }
}
