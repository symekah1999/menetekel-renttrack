"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";

interface Key { id: string; friendly_name?: string; created_at: string }

/** Fingerprint, face or screen-lock sign-in for this account. */
export default function PasskeyCard({ onMsg }: { onMsg: (m: string) => void }) {
  const [keys, setKeys] = useState<Key[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = (await getSupabase()?.auth.passkey.list()) ?? { data: null, error: null };
    if (!error && Array.isArray(data)) setKeys(data as Key[]);
  }, []);
  useEffect(() => { if (typeof PublicKeyCredential !== "undefined") load().catch(() => { /* not switched on */ }); }, [load]);
  if (!getSupabase() || typeof window === "undefined" || typeof PublicKeyCredential === "undefined") return null;
  async function add() {
    setBusy(true); setErr("");
    try {
      const { error } = await getSupabase()!.auth.registerPasskey();
      if (error) setErr(/cancel|not allowed|abort/i.test(error.message) ? "Nothing was added." : `It could not be added. Passkeys may not be switched on in Supabase yet (Authentication, Passkeys). ${error.message}`);
      else { onMsg("Done. Next time, choose Fingerprint or face on the sign-in page."); await load(); }
    } catch { setErr("This device could not add it."); } finally { setBusy(false); }
  }
  async function remove(k: Key) {
    if (!confirm("Remove this passkey? The device using it will need the password again.")) return;
    const { error } = await getSupabase()!.auth.passkey.delete({ passkeyId: k.id });
    if (error) setErr("It could not be removed."); else await load();
  }
  return (
    <section className="card mb-16" aria-labelledby="pk"><h2 className="h2 mb-8" id="pk">Fingerprint sign-in</h2>
      <p className="muted small mb-12">Sign in with this phone&apos;s fingerprint, face or screen lock. Your password keeps working.</p>
      {keys?.map((k) => <div className="set-row" key={k.id}><span>{k.friendly_name || "Passkey"} <span className="faint small">added {new Date(k.created_at).toLocaleDateString("en-GB")}</span></span><button className="linkish small" onClick={() => remove(k)}>Remove</button></div>)}
      {err && <p className="small owe mb-8" role="alert">{err}</p>}
      <button className="btn btn-line mt-8" disabled={busy} onClick={add}>{busy ? "Follow your phone…" : "Add this device"}</button>
    </section>
  );
}
