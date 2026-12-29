"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MONTHS } from "@/lib/config";
import { EMPTY_TENANT, TenantDetails, setTenantFrom } from "@/lib/tenants";
import { owedByTenant } from "@/lib/cumulative";
import { nairobiDate } from "@/lib/ledger";
import { Deduction, MoveOut, moveoutsTable, settle } from "@/lib/moveout";
import SignaturePad from "./SignaturePad";
import { IconAlert, IconCheck, IconPlus, IconX } from "./Icons";

/** Works out the final account when a tenant leaves, and marks the unit vacant from the month after. */
export default function MoveOutSheet({ year, month, floor, unit, d, onClose, onSaved }: { year: number; month: number; floor: number; unit: string; d: TenantDetails; onClose: () => void; onSaved: (msg: string) => void }) {
  const owed = useMemo(() => owedByTenant(year, month, floor, unit, d.tenant), [year, month, floor, unit, d.tenant]);
  const [leftOn, setLeftOn] = useState(nairobiDate());
  const [deposit, setDeposit] = useState(d.deposit ? String(d.deposit) : "");
  const [items, setItems] = useState<{ what: string; amount: string }[]>([]);
  const [note, setNote] = useState("");
  const [vacate, setVacate] = useState(true);
  const [sig, setSig] = useState<{ tenant?: string; management?: string }>({});
  const [err, setErr] = useState("");
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    close.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    document.addEventListener("keydown", key, true);
    return () => document.removeEventListener("keydown", key, true);
  }, [onClose]);

  const deductions: Deduction[] = items.map((i) => ({ what: i.what.trim(), amount: Math.round(Number(i.amount)) || 0 })).filter((i) => i.amount > 0);
  const r = settle(Number(deposit) || 0, owed, deductions);
  const build = (): MoveOut => ({ id: crypto.randomUUID(), floor, unit, tenant: d.tenant, createdAt: new Date().toISOString(), data: { leftOn, deposit: Number(deposit) || 0, owed, deductions, toTenant: r.toTenant, toLandlord: r.toLandlord, note: note.trim() } });
  async function pdf(m: MoveOut) { const { downloadMoveOut } = await import("@/lib/letters"); downloadMoveOut(m, sig); }
  async function finish() {
    if (deductions.some((x) => !x.what)) return setErr("Say what each deduction is for, so the tenant can see it.");
    if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(leftOn)) return setErr("Write the date like 31/01/2027.");
    const next = month + 1;
    if (!confirm(`Finish the move-out for ${d.tenant}?${vacate && next <= 11 ? `\n\nThe unit is marked vacant from ${MONTHS[next]}, in months already opened. ${MONTHS[month]} keeps the tenant and their rent.` : ""}`)) return;
    const m = build();
    await moveoutsTable.put(m);
    await pdf(m);
    let extra = "";
    if (vacate) {
      if (next <= 11 && setTenantFrom(year, next, floor, unit, { ...EMPTY_TENANT, vacant: true }) > 0) extra = ` The unit is vacant from ${MONTHS[next]}.`;
      else extra = ` When you open ${next <= 11 ? MONTHS[next] : `January ${year + 1}`}, mark the unit vacant there.`;
    }
    onSaved(`Move-out recorded for ${d.tenant}. ${r.toLandlord ? `KSh ${r.toLandlord.toLocaleString()} is still to be paid by the tenant.` : `KSh ${r.toTenant.toLocaleString()} is to be refunded.`}${extra}`);
  }
  return (
    <aside className="sheet moveout" role="dialog" aria-modal="true" aria-labelledby="mo-t" style={{ zIndex: 98 }}>
      <div className="sheet-head"><div><h2 className="h2" id="mo-t">Move-out: {d.tenant}</h2><p className="muted small">Floor {floor}, {unit}</p></div><button ref={close} className="btn btn-line btn-icon" onClick={onClose} aria-label="Close"><IconX /></button></div>
      <div className="stack gap-16">
        <section className="card card-flat stack gap-12">
          <div className="row gap-8 wrap">
            <label className="field grow" style={{ minWidth: 130 }}><span>Date they left</span><input className="input" value={leftOn} onChange={(e) => setLeftOn(e.target.value)} /></label>
            <label className="field grow" style={{ minWidth: 130 }}><span>Deposit held (KSh)</span><input className="input" inputMode="numeric" value={deposit} onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ""))} /></label>
          </div>
          <p className="small">{owed > 0 ? <>Rent and water owed up to {MONTHS[month]}: <b className="owe">KSh {owed.toLocaleString()}</b></> : owed < 0 ? <>Paid ahead: <b className="ok">KSh {(-owed).toLocaleString()}</b></> : "No rent or water is owed."}</p>
        </section>
        <section className="card card-flat stack gap-12">
          <h3 className="h3">Deductions</h3>
          {items.map((it, i) => (
            <div className="row gap-8" key={i}>
              <input className="input grow" placeholder="e.g. Repaint bedroom" aria-label="Deduction for" value={it.what} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, what: e.target.value } : x)))} />
              <input className="input" style={{ width: 100 }} inputMode="numeric" placeholder="KSh" aria-label="Amount" value={it.amount} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, amount: e.target.value.replace(/\D/g, "") } : x)))} />
              <button className="btn btn-line btn-icon" aria-label="Remove" onClick={() => setItems(items.filter((_, k) => k !== i))}><IconX /></button>
            </div>
          ))}
          <button className="btn btn-line btn-sm" style={{ justifySelf: "start" }} onClick={() => setItems([...items, { what: "", amount: "" }])}><IconPlus /> Add a deduction</button>
          <label className="field"><span>Note (optional)</span><textarea className="input textarea" maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        </section>
        <section className="card card-flat" aria-live="polite">
          <span className="muted small">{r.toLandlord ? "Still to be paid by the tenant" : "To refund to the tenant"}</span>
          <div className={`fc-num ${r.toLandlord ? "owe" : "ok"}`}>KSh {(r.toLandlord || r.toTenant).toLocaleString()}</div>
        </section>
        <section className="card card-flat stack gap-12">
          <h3 className="h3">Sign now (optional)</h3>
          <SignaturePad label="Tenant" onChange={(v) => setSig((s) => ({ ...s, tenant: v }))} />
          <SignaturePad label="Management" onChange={(v) => setSig((s) => ({ ...s, management: v }))} />
        </section>
        <label className="row gap-8"><input type="checkbox" checked={vacate} onChange={(e) => setVacate(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--brand)" }} /> <span>Mark the unit vacant from the month after</span></label>
        {err && <div className="banner banner-bad" role="alert" style={{ marginBottom: 0 }}><IconAlert /><span>{err}</span></div>}
        <div className="row gap-8 wrap" style={{ justifyContent: "flex-end" }}><button className="btn btn-line" onClick={() => pdf(build())}>Preview PDF</button><button className="btn btn-primary" onClick={finish}><IconCheck /> Finish move-out</button></div>
        <p className="faint tiny">The rent balance itself stays on the unit&apos;s record until it is paid or reversed. This statement does not record a payment.</p>
      </div>
    </aside>
  );
}
