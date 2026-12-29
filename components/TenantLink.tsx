"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import { waNumber, waUrl } from "@/lib/reminders";
import { IconChat } from "./Icons";

/** Give a tenant a private page with their balance and receipts. */
export default function TenantLink({ floor, unit, tenant, phone }: { floor: number; unit: string; tenant: string; phone: string }) {
  const [live, setLive] = useState<{ created_at: string; last_seen: string | null; tenant: string } | null>(null);
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getSupabase()?.from("tenant_links").select("created_at, last_seen, tenant").eq("floor", floor).eq("unit", unit).is("ended_at", null).maybeSingle().then(({ data }) => setLive(data as typeof live));
  }, [floor, unit, url]);
  if (!getSupabase()) return null;
  const mine = live && live.tenant.trim().toLowerCase() === tenant.trim().toLowerCase() ? live : null;
  async function make() {
    if (mine && !confirm("Make a new link? The old one stops working.")) return;
    setBusy(true); setMsg("");
    const r = await api<{ token: string }>("/api/tenant-link", { method: "POST", body: { floor, unit, tenant } });
    setBusy(false);
    if (r.ok) setUrl(`${window.location.origin}/t#${r.data.token}`); else setMsg(r.error);
  }
  async function end() {
    if (!confirm("Stop this link working?")) return;
    const r = await api("/api/tenant-link", { method: "POST", body: { floor, unit, tenant, end: true } });
    if (r.ok) { setUrl(""); setLive(null); setMsg("The link has been stopped."); } else setMsg(r.error);
  }
  const words = `Hello ${tenant.trim().split(/\s+/)[0]}, this is your private page for Floor ${floor}, ${unit}. You can see your balance and receipts and report repairs. Please don't share it: ${url}`;
  return (
    <section className="card card-flat mt-16" aria-labelledby="tl"><h3 className="h3 mb-8" id="tl">Tenant&apos;s own page</h3>
      <p className="muted small mb-12">A private link where {tenant.trim().split(/\s+/)[0]} sees their balance and receipts, pays, and reports repairs. It stops by itself when the tenant changes.</p>
      {url ? (
        <div className="stack gap-8"><input className="input" readOnly value={url} aria-label="The link" onFocus={(e) => e.target.select()} />
          <div className="row gap-8 wrap"><button type="button" className="btn btn-line btn-sm" onClick={() => navigator.clipboard?.writeText(url).then(() => setMsg("Copied."))}>Copy</button>
            {waNumber(phone) && <a className="btn btn-primary btn-sm" target="_blank" rel="noreferrer" href={waUrl(phone, words)}><IconChat /> Send on WhatsApp</a>}</div>
          <p className="faint tiny">Send it now: for safety the app can&apos;t show this link again, only make a new one.</p></div>
      ) : (
        <div className="row gap-8 wrap"><button type="button" className="btn btn-line" disabled={busy} onClick={make}>{mine ? "Make a new link" : "Make a link"}</button>{mine && <button type="button" className="btn btn-line" onClick={end}>Stop the link</button>}</div>
      )}
      {mine && !url && <p className="faint small mt-8">{mine.last_seen ? `Last opened ${new Date(mine.last_seen).toLocaleDateString("en-GB")}.` : "Not opened yet."}</p>}
      {msg && <p className="small mt-8" role="status">{msg}</p>}
    </section>
  );
}
