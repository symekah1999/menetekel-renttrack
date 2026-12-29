"use client";

import { useEffect, useState } from "react";
import { FLOORS, PROPERTY, unitsForFloor } from "@/lib/config";
import { REMINDERS_OFF, ReminderSettings } from "@/lib/reminderPlan";
import { readSetting, writeSetting } from "@/lib/settingsStore";
import { accountFor } from "@/lib/account";
import { api } from "@/lib/api";
import Fold from "./Fold";

interface Look { sms: boolean; cron: boolean; ready: boolean; list: { floor: number; unit: string; tenant: string; reachable: boolean; text: string }[]; log: { kind: string; floor: number; unit: string; status: string; note: string | null; at: string }[] }

/** SMS reminders that go out by themselves, with a preview of every word first. */
export default function AutoReminders({ owner }: { owner: boolean }) {
  const [s, setS] = useState<ReminderSettings>(REMINDERS_OFF);
  const [look, setLook] = useState<Look | null>(null);
  const [msg, setMsg] = useState("");
  const [to, setTo] = useState("");
  useEffect(() => { setS({ ...REMINDERS_OFF, ...readSetting<Partial<ReminderSettings>>("reminders", {}) }); preview("before"); }, []);
  async function preview(kind: string) { const r = await api<Look>(`/api/reminders?kind=${kind}`); if (r.ok) setLook(r.data); else setMsg(r.error); }
  async function save(next: ReminderSettings) { setS(next); await writeSetting("reminders", next); setMsg("Saved."); }
  const ready = !!look && look.sms && look.cron && look.ready;
  const tick = (label: string, on: boolean, set: (v: boolean) => void) => <label className="row gap-8"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--brand)" }} /> <span>{label}</span></label>;
  const toggleAfter = (d: number, v: boolean) => save({ ...s, after: v ? [...s.after.filter((x) => x !== d), d].sort((a, b) => a - b) : s.after.filter((x) => x !== d) });
  const due = PROPERTY.dueDay;
  return (
    <Fold id="autorem" title="Paybill and automatic reminders" hint={s.on && ready ? "SMS reminders are on" : "Payments that record themselves, and SMS reminders"}>
      <h3 className="h3 mb-8">Paybill</h3>
      <p className="muted small mb-12">Each tenant pays with their own account number, floor then unit: <b>{accountFor(2, "Unit 3")}</b> is Floor 2, Unit 3. Payments then record themselves.</p>
      <label className="field mb-12" style={{ maxWidth: 240 }}><span>Paybill number (shown in reminders)</span><input className="input" inputMode="numeric" value={s.paybill} onChange={(e) => setS({ ...s, paybill: e.target.value.replace(/\D/g, "").slice(0, 10) })} onBlur={() => save(s)} /></label>
      {owner && <button className="btn btn-line btn-sm" onClick={async () => { if (!confirm("Tell Safaricom to report this Paybill's payments to RentTrack? If another system already receives them, it may stop.")) return; const r = await api("/api/pay/register", { method: "POST" }); setMsg(r.ok ? "Connected. The next Paybill payment will appear by itself." : r.error); }}>Connect the Paybill</button>}
      <hr className="divider" />
      <h3 className="h3 mb-8">SMS reminders</h3>
      {look && !ready && <p className="small part mb-12">Not ready yet: {[!look.ready && "run supabase-release-3.sql", !look.sms && "add the Africa's Talking settings", !look.cron && "add CRON_SECRET"].filter(Boolean).join(", ")}.</p>}
      <div className="stack gap-8 mb-16">
        {tick("Send reminders by SMS at about 8 in the morning", s.on, (on) => { if (on && !confirm("Switch on automatic SMS? Each message costs money. Only units with a balance are written to.")) return; save({ ...s, on }); })}
        {tick(`2 days before, on the ${due - 2}rd`, s.before > 0, (v) => save({ ...s, before: v ? 2 : 0 }))}
        {tick(`On the due day, the ${due}th`, s.onDay, (onDay) => save({ ...s, onDay }))}
        {tick(`2 days late, on the ${due + 2}th`, s.after.includes(2), (v) => toggleAfter(2, v))}
        {tick(`9 days late, on the ${due + 9}th`, s.after.includes(9), (v) => toggleAfter(9, v))}
      </div>
      <label className="field mb-12" style={{ maxWidth: 260 }}><span>Never write to</span><select className="select" value="" onChange={(e) => e.target.value && save({ ...s, skip: [...new Set([...s.skip, e.target.value])] })}><option value="">Add a unit…</option>{FLOORS.flatMap((f) => unitsForFloor(f).map((u) => <option key={`${f}|${u.label}`} value={`${f}|${u.label}`}>Floor {f}, {u.label}</option>))}</select></label>
      {s.skip.length > 0 && <div className="row gap-8 wrap mb-12">{s.skip.map((k) => <button key={k} className="btn btn-line btn-sm" onClick={() => save({ ...s, skip: s.skip.filter((x) => x !== k) })}>{k.replace("|", ", ").replace(/^/, "Floor ")} ✕</button>)}</div>}
      <div className="row gap-8 wrap mb-12"><button className="btn btn-line btn-sm" onClick={() => preview("before")}>Preview early</button><button className="btn btn-line btn-sm" onClick={() => preview("after2")}>Preview late</button></div>
      {look && <details className="mb-12"><summary className="strong small" style={{ cursor: "pointer" }}>{look.list.length} would be written to today{look.list.some((x) => !x.reachable) ? `, ${look.list.filter((x) => !x.reachable).length} have no usable number` : ""}</summary>{look.list.slice(0, 40).map((x) => <p className="small mt-8" key={`${x.floor}${x.unit}`}><b>Floor {x.floor}, {x.unit}{x.reachable ? "" : " (no number)"}</b><br /><span className="muted">{x.text}</span></p>)}</details>}
      {look && look.log.length > 0 && <details className="mb-12"><summary className="strong small" style={{ cursor: "pointer" }}>Recently sent</summary>{look.log.map((l, i) => <p className="small mt-8" key={i}>{new Date(l.at).toLocaleDateString("en-GB")}: Floor {l.floor}, {l.unit}, <span className={l.status === "failed" ? "owe" : "muted"}>{l.status}{l.note ? ` (${l.note})` : ""}</span></p>)}</details>}
      <div className="row gap-8 wrap"><input className="input" style={{ maxWidth: 180 }} inputMode="tel" placeholder="Your number" aria-label="Number for a test SMS" value={to} onChange={(e) => setTo(e.target.value)} /><button className="btn btn-line btn-sm" disabled={!to} onClick={async () => { const r = await api("/api/reminders", { method: "POST", body: { to } }); setMsg(r.ok ? "Test sent. It should arrive in a minute." : r.error); }}>Send me a test</button></div>
      {msg && <p className="small mt-12" role="status">{msg}</p>}
    </Fold>
  );
}
