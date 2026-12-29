"use client";

import EmptyArt from "@/components/EmptyArt";
import { useEffect, useMemo, useRef, useState } from "react";
import { FLOORS, unitsForFloor } from "@/lib/config";
import { SYNC_EVENT } from "@/lib/cloud";
import { getSupabase } from "@/lib/supabase";
import { REPAIR_LABEL, Repair, RepairStatus, SHARED, daysOpen, repairsTable, sortRepairs } from "@/lib/repairs";
import { addExpense } from "@/lib/expensesStore";
import { nairobiDate } from "@/lib/ledger";
import { shrinkPhoto } from "@/lib/photo";
import { isManager, useRole } from "@/lib/roles";
import AuthGuard from "@/components/AuthGuard";
import Intro from "@/components/Intro";
import NeedsSetup from "@/components/NeedsSetup";
import { IconCheck, IconPlus, IconX } from "@/components/Icons";

const STATUSES: RepairStatus[] = ["open", "doing", "done"];

function Report({ onDone }: { onDone: () => void }) {
  const [where, setWhere] = useState("");
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [photo, setPhoto] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!where || !title.trim()) return setErr("Choose where it is and say what is wrong.");
    const [f, unit] = where.split("|");
    const now = new Date().toISOString();
    setBusy(true);
    await repairsTable.put({ id: crypto.randomUUID(), floor: Number(f), unit, title: title.trim(), detail: detail.trim(), urgent, status: "open", cost: null, expenseId: null, source: "app", reportedAt: now, doneAt: null, updatedAt: now }, photo ? { photo } : undefined);
    onDone();
  }
  return (
    <form className="card mb-16 stack gap-12" onSubmit={save}>
      <div className="row between"><h2 className="h2">Report a repair</h2><button type="button" className="btn btn-line btn-icon" aria-label="Close" onClick={onDone}><IconX /></button></div>
      <label className="field"><span>Where</span>
        <select className="select" value={where} onChange={(e) => setWhere(e.target.value)}>
          <option value="">Choose…</option><option value={`0|${SHARED}`}>{SHARED} (stairs, roof, gate, tank)</option>
          {FLOORS.map((f) => <optgroup key={f} label={`Floor ${f}`}>{unitsForFloor(f).map((u) => <option key={u.label} value={`${f}|${u.label}`}>Floor {f}, {u.label}</option>)}</optgroup>)}
        </select></label>
      <label className="field"><span>What is wrong</span><input className="input" maxLength={120} placeholder="e.g. Kitchen tap leaking" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="field"><span>Details (optional)</span><textarea className="input textarea" maxLength={1000} value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
      <label className="row gap-8"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} style={{ width: 20, height: 20, accentColor: "var(--brand)" }} /> <span>Urgent (water, power or safety)</span></label>
      <input ref={file} type="file" accept="image/*" hidden aria-label="Photo" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setPhoto(await shrinkPhoto(f)); setErr(""); } catch (x) { setErr(x instanceof Error ? x.message : "That photo could not be opened."); } }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="The problem" className="wphoto" />}
      {err && <p className="small owe" role="alert">{err}</p>}
      <div className="row gap-8 between wrap"><button type="button" className="btn btn-line" onClick={() => file.current?.click()}>{photo ? "Change photo" : "Add a photo"}</button><button className="btn btn-primary" disabled={busy}><IconCheck /> Save</button></div>
    </form>
  );
}

function Card({ r, manager }: { r: Repair; manager: boolean }) {
  const [cost, setCost] = useState(r.cost === null ? "" : String(r.cost));
  const [photo, setPhoto] = useState<string | null>(null);
  const put = (p: Partial<Repair>) => repairsTable.put({ ...r, ...p, updatedAt: new Date().toISOString() });
  const days = daysOpen(r);
  const move = (status: RepairStatus) => put({ status, doneAt: status === "done" ? new Date().toISOString() : null });

  /** Finished work with a cost becomes an expense, once. */
  async function charge() {
    const n = Math.round(Number(cost));
    if (!(n > 0) || r.expenseId) return;
    if (!confirm(`Add KSh ${n.toLocaleString()} to this month's running costs?`)) return;
    const [, m, y] = nairobiDate().split("/").map(Number);
    const id = crypto.randomUUID();
    await put({ cost: n, expenseId: id }); // first, so a double tap cannot charge it twice
    await addExpense({ id, year: y, month: m - 1, date: nairobiDate(), category: "repairs", amount: n, note: `${r.unit === SHARED ? SHARED : `Floor ${r.floor}, ${r.unit}`}: ${r.title}`.slice(0, 500), createdAt: new Date().toISOString(), synced: false });
  }
  async function look() {
    if (photo !== null) return setPhoto(null);
    const { data } = (await getSupabase()?.from("repairs").select("photo").eq("id", r.id).maybeSingle()) ?? { data: null };
    setPhoto(typeof data?.photo === "string" ? data.photo : "");
  }
  return (
    <li className={`card card-flat rep ${r.status}`}>
      <div className="row between gap-8" style={{ alignItems: "flex-start" }}>
        <div><div className="strong">{r.title}{r.urgent && r.status !== "done" && <span className="pill pill-owe" style={{ marginLeft: 8 }}>Urgent</span>}</div>
          <div className="muted small">{r.unit === SHARED ? SHARED : `Floor ${r.floor}, ${r.unit}`} · {r.status === "done" ? `fixed in ${days} day${days === 1 ? "" : "s"}` : days === 0 ? "reported today" : `waiting ${days} day${days === 1 ? "" : "s"}`}{r.source !== "app" ? " · from the tenant" : ""}{r.synced === false && getSupabase() ? " · not sent yet" : ""}</div></div>
      </div>
      {r.detail && <p className="small mt-8" style={{ whiteSpace: "pre-wrap" }}>{r.detail}</p>}
      <div className="row gap-8 wrap mt-12">
        <div className="seg" role="group" aria-label={`Progress of ${r.title}`}>{STATUSES.map((s) => <button key={s} aria-pressed={r.status === s} onClick={() => r.status !== s && move(s)}>{REPAIR_LABEL[s]}</button>)}</div>
        {getSupabase() && <button className="btn btn-line btn-sm" onClick={look}>{photo !== null ? "Hide photo" : "Photo"}</button>}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo ? <img src={photo} alt={r.title} className="wphoto mt-12" /> : photo === "" && <p className="faint small mt-8">No photo was added.</p>}
      {manager && r.status !== "open" && (r.expenseId ? <p className="small ok mt-12">KSh {(r.cost ?? 0).toLocaleString()} added to running costs.</p> : (
        <div className="row gap-8 mt-12"><input className="input" style={{ maxWidth: 150 }} inputMode="numeric" placeholder="Cost (KSh)" aria-label="Cost" value={cost} onChange={(e) => setCost(e.target.value.replace(/\D/g, ""))} />
          <button className="btn btn-line btn-sm" disabled={!(Number(cost) > 0)} onClick={charge}>Add to running costs</button></div>
      ))}
    </li>
  );
}

function RepairsInner() {
  const role = useRole();
  const [list, setList] = useState<Repair[]>([]);
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const read = () => setList(repairsTable.load());
    read();
    if (new URLSearchParams(window.location.search).get("new") === "1") setAdding(true);
    window.addEventListener(SYNC_EVENT, read);
    repairsTable.sync().finally(read);
    return () => window.removeEventListener(SYNC_EVENT, read);
  }, []);
  const sorted = useMemo(() => sortRepairs(list), [list]);
  const open = sorted.filter((r) => r.status !== "done"), fixed = sorted.filter((r) => r.status === "done");
  return (
    <main className="shell page" style={{ maxWidth: 780 }}>
      <div className="row between gap-12 mb-8"><h1 className="h1">Repairs</h1>{!adding && <button className="btn btn-primary" onClick={() => setAdding(true)}><IconPlus /> Report</button>}</div>
      <div className="mb-16"><Intro>Everything that needs fixing, from the day it is reported to the day it is done. The cost can go straight into running costs.</Intro></div>
      {repairsTable.missing() && <NeedsSetup />}
      {adding && <Report onDone={() => setAdding(false)} />}
      <div className="seg mb-16" role="group" aria-label="Show"><button aria-pressed={!done} onClick={() => setDone(false)}>To do ({open.length})</button><button aria-pressed={done} onClick={() => setDone(true)}>Fixed ({fixed.length})</button></div>
      {(done ? fixed : open).length === 0 ? <div className="card empty-state"><EmptyArt kind="tools" /><p className="muted">{done ? "Nothing has been marked as fixed yet." : "Nothing needs fixing."}</p></div>
        : <ul className="stack gap-8" style={{ listStyle: "none" }}>{(done ? fixed : open).map((r) => <Card key={r.id} r={r} manager={isManager(role)} />)}</ul>}
    </main>
  );
}
export default function RepairsPage() { return <AuthGuard><RepairsInner /></AuthGuard>; }
