"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";

const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (k.length % 4)) % 4)), (c) => c.charCodeAt(0));

/** Alerts on this phone when money arrives or a repair is reported. Hidden until the server has its keys. */
export default function AlertsCard() {
  const [key, setKey] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!getSupabase() || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    fetch("/api/push").then((r) => r.json()).then((j) => setKey(j.key ?? null)).catch(() => { /* offline */ });
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setOn(!!s)).catch(() => { /* not available */ });
  }, []);
  if (!key) return null;
  async function toggle() {
    setBusy(true); setMsg("");
    try {
      const reg = await navigator.serviceWorker.ready;
      const had = await reg.pushManager.getSubscription();
      if (had) { await api("/api/push", { method: "DELETE", body: { endpoint: had.endpoint } }); await had.unsubscribe(); setOn(false); return; }
      if ((await Notification.requestPermission()) !== "granted") { setMsg("Alerts are blocked for this site. Allow notifications in your phone's settings, then try again."); return; }
      const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key!) });
      const r = await api("/api/push", { method: "POST", body: s.toJSON() });
      if (!r.ok) { await s.unsubscribe(); setMsg(r.error); return; }
      setOn(true); setMsg("Alerts are on for this phone.");
    } catch { setMsg("This phone could not switch alerts on."); } finally { setBusy(false); }
  }
  return (
    <section className="card mb-16" aria-labelledby="al"><h2 className="h2 mb-8" id="al">Alerts on this phone</h2>
      <p className="muted small mb-12">Hear about it when a payment arrives or a repair is reported, even with the app closed.</p>
      {msg && <p className="small mb-8" role="status">{msg}</p>}
      <button className="btn btn-line" disabled={busy} onClick={toggle}>{on ? "Turn alerts off" : "Turn alerts on"}</button></section>
  );
}
