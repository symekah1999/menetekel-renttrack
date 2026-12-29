"use client";

import { useCallback, useEffect, useState } from "react";
import { IconAlert, IconBuilding, IconCheck, IconPhone } from "@/components/Icons";

interface Month { label: string; rent: number; water: number; paid: number; balance: number; receipts: { on: string; amount: number; receipt: string }[] }
interface View { name: string; floor: number; unit: string; account: string; owed: number; canPay: boolean; months: Month[] }
const n = (x: number) => Math.abs(x).toLocaleString();

/** What a tenant sees from their own link. The secret sits after the # so it never reaches a server log. */
export default function TenantPage() {
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [amount, setAmount] = useState("");
  const [text, setText] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const call = useCallback(async (body: object) => {
    try {
      const r = await fetch("/api/tenant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: window.location.hash.slice(1), ...body }) });
      const j = await r.json().catch(() => ({}));
      return r.ok ? { ok: true as const, data: j } : { ok: false as const, error: String(j.error ?? "Something went wrong. Try again.") };
    } catch { return { ok: false as const, error: "No connection. Try again when you are online." }; }
  }, []);
  const load = useCallback(async () => {
    const r = await call({ action: "view" });
    if (!r.ok) return setErr(r.error);
    setErr(""); setV(r.data as View); setAmount((a) => a || (r.data.owed > 0 ? String(r.data.owed) : ""));
  }, [call]);
  useEffect(() => { load(); window.addEventListener("hashchange", load); return () => window.removeEventListener("hashchange", load); }, [load]);

  async function act(body: object, done?: () => void) {
    setBusy(true); setNote(null);
    const r = await call(body);
    setBusy(false);
    setNote({ ok: r.ok, text: r.ok ? r.data.message : r.error });
    if (r.ok) done?.();
  }

  return (
    <main className="shell page" style={{ maxWidth: 560 }}>
      <div className="brand mb-24"><span className="brand-mark"><IconBuilding width={20} height={20} /></span><span className="brand-name">Menetekel Apartments</span></div>
      {err ? <div className="card"><h1 className="h2 mb-8">We can&apos;t open this page</h1><p className="muted mb-16">{err}</p><button className="btn btn-line" onClick={load}>Try again</button></div>
        : !v ? <p className="muted" role="status">Opening your page…</p> : (
          <>
            <h1 className="h1 mb-4">Hello {v.name}</h1><p className="muted mb-16">Floor {v.floor}, {v.unit}</p>
            <section className={`hero-card balance-hero mb-16`} aria-label="Your balance" style={{ display: "block" }}>
              <p className="hero-sub">{v.owed > 0 ? "You owe" : v.owed < 0 ? "You are ahead by" : "Fully paid"}</p>
              <div className="display-num"><small>KSh</small>{n(v.owed)}</div>
              {v.owed <= 0 && <p className="hero-sub">Thank you.</p>}
            </section>
            {note && <div className={`banner ${note.ok ? "banner-ok" : "banner-bad"}`} role="status">{note.ok ? <IconCheck /> : <IconAlert />}<span>{note.text}</span></div>}
            {v.owed > 0 && v.canPay && (
              <form className="card mb-16" onSubmit={(e) => { e.preventDefault(); act({ action: "pay", amount: Number(amount) }); }}>
                <h2 className="h2 mb-8">Pay with M-Pesa</h2>
                <p className="muted small mb-12">A prompt comes to the phone number the management has for you. Enter your PIN there, never on this page.</p>
                <div className="row gap-8"><label className="field grow"><span>Amount (KSh)</span><input className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} /></label>
                  <button className="btn btn-primary btn-pay" style={{ alignSelf: "flex-end" }} disabled={busy || !(Number(amount) > 0)}><IconPhone /> Pay</button></div>
              </form>
            )}
            <section className="card mb-16"><h2 className="h2 mb-8">Month by month</h2>
              {v.months.map((m) => (
                <details key={m.label} className="set-row" style={{ display: "block" }}>
                  <summary className="row between" style={{ cursor: "pointer", minHeight: 44 }}><span className="strong">{m.label}</span><span className={m.balance > 0 ? "owe strong" : "ok strong"}>{m.balance > 0 ? `${n(m.balance)} to pay` : m.balance < 0 ? `${n(m.balance)} ahead` : "Paid"}</span></summary>
                  <p className="small muted">Rent {n(m.rent)}{m.water ? `, water and other charges ${n(m.water)}` : ""}. Paid {n(m.paid)}.</p>
                  {m.receipts.map((r, i) => <p className="stub-line" key={i}><span>{r.on}{r.receipt ? <small>{r.receipt}</small> : null}</span><b>KSh {n(r.amount)}</b></p>)}
                </details>
              ))}
            </section>
            <form className="card mb-16" onSubmit={(e) => { e.preventDefault(); act({ action: "repair", text }, () => setText("")); }}>
              <h2 className="h2 mb-8">Report a repair</h2>
              <label className="field"><span>What is wrong?</span><textarea className="input textarea" maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. The kitchen tap is leaking" /></label>
              <button className="btn btn-line mt-12" disabled={busy || text.trim().length < 4}>Send to the management</button>
            </form>
            <p className="faint small">This page is private to you. Anyone with the link can see it, so don&apos;t share it.</p>
          </>
        )}
    </main>
  );
}
