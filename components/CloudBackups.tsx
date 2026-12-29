"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/** The weekly backups kept in the building's own private storage. Owner only. */
export default function CloudBackups() {
  const [s, setS] = useState<{ automatic: boolean; files: { name: string; bytes: number }[] } | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = () => api<{ automatic: boolean; files: { name: string; bytes: number }[] }>("/api/backup").then((r) => (r.ok ? setS(r.data) : setMsg(r.error)));
  useEffect(() => { load(); }, []);
  async function make() { setBusy(true); setMsg(""); const r = await api<{ name: string }>("/api/backup", { method: "POST" }); setBusy(false); setMsg(r.ok ? "Backup saved." : r.error); if (r.ok) load(); }
  async function get(name: string) { const r = await api<{ url: string }>(`/api/backup?name=${encodeURIComponent(name)}`); if (r.ok) window.location.href = r.data.url; else setMsg(r.error); }
  return (
    <div className="mt-16"><hr className="divider" /><h3 className="h3 mb-8">Weekly cloud backup</h3>
      <p className="muted small mb-12">{s && !s.automatic ? "Not running yet: add CRON_SECRET in Vercel to switch it on. You can still make one now." : "Made every Monday. The newest twelve are kept."}</p>
      {s?.files.map((f) => <div className="set-row" key={f.name}><span>{f.name.replace(/^menetekel-|\.json$/g, "")} <span className="faint small">{Math.max(1, Math.round(f.bytes / 1024)).toLocaleString()} KB</span></span><button className="linkish small" onClick={() => get(f.name)}>Download</button></div>)}
      {s && s.files.length === 0 && <p className="faint small">None yet.</p>}
      {msg && <p className="small mt-8" role="status">{msg}</p>}
      <button className="btn btn-line btn-sm mt-12" disabled={busy} onClick={make}>{busy ? "Saving…" : "Back up now"}</button>
    </div>
  );
}
