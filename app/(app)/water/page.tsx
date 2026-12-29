"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FLOORS, MONTHS } from "@/lib/config";
import { Entry, getActiveYear, saveMonth, stepMonth, switchYear } from "@/lib/store";
import { nairobiClock } from "@/lib/scene";
import { useMonth } from "@/lib/useMonth";
import { Reading, readingProblem, readingsFor, readingsTable, usualUse, waterCharge, waterPrice } from "@/lib/water";
import { writeSetting } from "@/lib/settingsStore";
import { isManager, useRole } from "@/lib/roles";
import { shrinkPhoto } from "@/lib/photo";
import { aiAvailable, api } from "@/lib/api";
import AuthGuard from "@/components/AuthGuard";
import Intro from "@/components/Intro";
import NeedsSetup from "@/components/NeedsSetup";
import Fold from "@/components/Fold";
import { IconAlert, IconCheck, IconChevron } from "@/components/Icons";

function UnitRow({ e, year, month, all, ai, onSaved }: { e: Entry; year: number; month: number; all: Reading[]; ai: boolean; onSaved: (e: Entry, r: Reading) => void }) {
  const { here, before } = useMemo(() => readingsFor(all, e.floor, e.unit, year, month), [all, e.floor, e.unit, year, month]);
  const [open, setOpen] = useState(false);
  const [prev, setPrev] = useState("");
  const [now, setNow] = useState("");
  const [photo, setPhoto] = useState("");
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const price = waterPrice();

  function start() {
    setPrev(String(here?.prev ?? before?.now ?? "")); setNow(here ? String(here.now) : ""); setPhoto(""); setNote(null); setOpen(true);
  }
  const p = prev.trim() === "" ? NaN : Number(prev), n = now.trim() === "" ? NaN : Number(now);
  const problem = Number.isFinite(p) && Number.isFinite(n) ? readingProblem(p, n, usualUse(all, e.floor, e.unit, year, month)) : null;
  const wrong = !Number.isFinite(p) || !Number.isFinite(n) || p < 0 || n < p;
  const charge = wrong ? 0 : waterCharge(p, n, price);

  async function picked(f: File) {
    setBusy(true); setNote(null);
    try {
      const small = await shrinkPhoto(f);
      setPhoto(small);
      if (ai) {
        setNote({ bad: false, text: "Reading the meter…" });
        const r = await api<{ reading: number | null; sure: boolean }>("/api/meter", { method: "POST", body: { photo: small } });
        if (!r.ok) setNote({ bad: true, text: `${r.error} Type the reading instead; the photo is attached.` });
        else if (r.data.reading === null) setNote({ bad: true, text: "The number could not be read. Type it in; the photo is attached." });
        else { setNow(String(r.data.reading)); setNote({ bad: !r.data.sure, text: r.data.sure ? `Read as ${r.data.reading}. Check it against the meter before saving.` : `It looks like ${r.data.reading}, but the photo is unclear. Check it carefully.` }); }
      } else setNote({ bad: false, text: "Photo attached. Now type the reading." });
    } catch (x) { setNote({ bad: true, text: x instanceof Error ? x.message : "That photo could not be opened." }); }
    finally { setBusy(false); }
  }

  async function save() {
    if (wrong) return;
    if (problem && !confirm(`${problem}\n\nSave it anyway?`)) return;
    if (e.water > 0 && e.water !== charge && !here && !confirm(`${e.unit} already has KSh ${e.water.toLocaleString()} for water and other charges this month. Replace it with KSh ${charge.toLocaleString()}?`)) return;
    const r: Reading = { id: crypto.randomUUID(), year, month, floor: e.floor, unit: e.unit, prev: p, now: n, charge, createdAt: new Date().toISOString() };
    setBusy(true);
    await readingsTable.put(r, photo ? { photo } : undefined);
    setBusy(false); setOpen(false);
    onSaved(e, r);
  }

  return (
    <li className="card card-flat wrow">
      <button type="button" className="wrow-head" onClick={() => (open ? setOpen(false) : start())} aria-expanded={open}>
        <span className={`pill ${here ? "pill-paid" : "pill-none"}`}>{e.unit.replace("Unit ", "")}</span>
        <span className="grow"><b>{e.tenant || "No name yet"}</b><span className="muted small">{here ? `${here.prev.toLocaleString()} to ${here.now.toLocaleString()} · ${(here.now - here.prev).toLocaleString()} units` : before ? `Last reading ${before.now.toLocaleString()}` : "No reading yet"}</span></span>
        <b>{here ? `KSh ${here.charge.toLocaleString()}` : e.water > 0 ? `KSh ${e.water.toLocaleString()}` : "—"}</b>
        <IconChevron className={open ? "turned" : ""} aria-hidden />
      </button>
      {open && (
        <div className="stack gap-12 mt-12">
          <div className="row gap-8 wrap">
            <label className="field grow" style={{ minWidth: 120 }}><span>Previous reading</span><input className="input" inputMode="decimal" value={prev} onChange={(x) => setPrev(x.target.value.replace(/[^\d.]/g, ""))} /></label>
            <label className="field grow" style={{ minWidth: 120 }}><span>Reading now</span><input className="input" inputMode="decimal" value={now} autoFocus onChange={(x) => setNow(x.target.value.replace(/[^\d.]/g, ""))} /></label>
          </div>
          <input ref={file} type="file" accept="image/*" capture="environment" hidden aria-label="Photo of the meter" onChange={(x) => { const f = x.target.files?.[0]; if (f) picked(f); x.target.value = ""; }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {photo && <img src={photo} alt="The meter" className="wphoto" />}
          {note && <p className={`small ${note.bad ? "part" : "muted"}`} role="status">{note.text}</p>}
          {problem && <p className="small part row gap-8"><IconAlert width={18} height={18} /> {problem}</p>}
          <div className="row between gap-8 wrap">
            <button type="button" className="btn btn-line" disabled={busy} onClick={() => file.current?.click()}>{photo ? "Take it again" : ai ? "Read from a photo" : "Add a photo"}</button>
            <button type="button" className="btn btn-primary" disabled={busy || wrong} onClick={save}><IconCheck /> Save{wrong ? "" : ` KSh ${charge.toLocaleString()}`}</button>
          </div>
        </div>
      )}
    </li>
  );
}

function WaterInner() {
  const role = useRole();
  const [month, setMonth] = useState(nairobiClock().month);
  const [floor, setFloor] = useState(0);
  const [tick, setTick] = useState(0);
  const [ai, setAi] = useState(false);
  const [msg, setMsg] = useState("");
  const [rate, setRate] = useState({ perUnit: "", fixed: "" });
  const mv = useMonth(month);

  useEffect(() => {
    if (new Date().getFullYear() !== getActiveYear()) setMonth(11);
    aiAvailable().then(setAi);
    readingsTable.sync().finally(() => { setTick((t) => t + 1); const p = waterPrice(); setRate({ perUnit: p.perUnit ? String(p.perUnit) : "", fixed: p.fixed ? String(p.fixed) : "" }); });
  }, []);
  const all = useMemo(() => readingsTable.load(), [tick, mv.eff]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = mv.loaded ? stepMonth(mv.year, month, -1) : null, next = mv.loaded ? stepMonth(mv.year, month, 1) : null;
  const go = (to: { year: number; month: number } | null) => { if (!to) return; if (to.year !== mv.year) switchYear(to.year); setMonth(to.month); };

  const occupied = mv.raw.filter((r) => !r.vacant);
  const done = occupied.filter((r) => readingsFor(all, r.floor, r.unit, mv.year, month).here).length;
  const price = waterPrice();

  function saved(e: Entry, r: Reading) {
    // Read the month again: someone else's change may have arrived while this was being typed.
    saveMonth(month, mv.raw.map((x) => (x.floor === e.floor && x.unit === e.unit ? { ...x, water: r.charge, ts: Date.now() } : x)), mv.year);
    mv.reload(); setTick((t) => t + 1);
    setMsg(`Saved. Floor ${e.floor}, ${e.unit} is charged KSh ${r.charge.toLocaleString()} for water in ${MONTHS[month]}.`);
  }

  return (
    <main className="shell page" style={{ maxWidth: 780 }}>
      <h1 className="h1 mb-8">Water</h1>
      <div className="mb-16"><Intro>Type each meter reading, or photograph the meter. The charge is worked out and added to the unit&apos;s bill for the month.</Intro></div>
      {readingsTable.missing() && <NeedsSetup />}
      {msg && <div className="banner banner-ok" role="status"><IconCheck /><span>{msg}</span><button className="x" aria-label="Dismiss" onClick={() => setMsg("")}>✕</button></div>}

      {isManager(role) && (
        <Fold id="price" title="Water price" hint={price.perUnit > 0 ? `KSh ${price.perUnit} a unit${price.fixed ? ` plus KSh ${price.fixed} a month` : ""}` : "Set this first"} defaultOpen={price.perUnit <= 0}>
          <div className="row gap-8 wrap">
            <label className="field grow" style={{ minWidth: 130 }}><span>KSh per unit (m³)</span><input className="input" inputMode="decimal" value={rate.perUnit} onChange={(e) => setRate({ ...rate, perUnit: e.target.value.replace(/[^\d.]/g, "") })} /></label>
            <label className="field grow" style={{ minWidth: 130 }}><span>Fixed each month (optional)</span><input className="input" inputMode="numeric" value={rate.fixed} onChange={(e) => setRate({ ...rate, fixed: e.target.value.replace(/\D/g, "") })} /></label>
            <button className="btn btn-primary" style={{ alignSelf: "flex-end" }} disabled={!(Number(rate.perUnit) > 0)}
              onClick={async () => { await writeSetting("water", { perUnit: Number(rate.perUnit), fixed: Number(rate.fixed) || 0 }); setMsg("Water price saved. It applies to readings you save from now on."); setTick((t) => t + 1); }}>Save price</button>
          </div>
        </Fold>
      )}

      <div className="toolbar">
        <div className="month-nav" role="group" aria-label="Month">
          <button className="btn btn-line btn-icon" aria-label="Previous month" disabled={!back} onClick={() => go(back)}><IconChevron dir="left" /></button>
          <strong aria-live="polite">{MONTHS[month]} {mv.year || ""}</strong>
          <button className="btn btn-line btn-icon" aria-label="Next month" disabled={!next} onClick={() => go(next)}><IconChevron /></button>
        </div>
        <div className="seg" role="group" aria-label="Floor">{FLOORS.map((f) => <button key={f} aria-pressed={floor === f} onClick={() => setFloor(f)}><span className="hide-sm">Floor </span>{f}</button>)}</div>
        {mv.billed && <span className="muted small">{done} of {occupied.length} read</span>}
      </div>

      {!mv.loaded ? null : !mv.billed ? <div className="card"><p className="muted">{MONTHS[month]} hasn&apos;t been opened yet. {isManager(role) ? "Open it from Collect rent first." : "Ask the manager to open it first."}</p></div>
        : price.perUnit <= 0 ? <div className="card"><p className="muted">{isManager(role) ? "Set the water price above, then the meters can be read." : "The manager needs to set the water price first."}</p></div> : (
          <ul className="stack gap-8" style={{ listStyle: "none" }}>
            {mv.raw.filter((r) => r.floor === floor && !r.vacant).map((e) => <UnitRow key={`${mv.year}-${month}-${e.floor}-${e.unit}`} e={e} year={mv.year} month={month} all={all} ai={ai} onSaved={saved} />)}
          </ul>
        )}
    </main>
  );
}
export default function WaterPage() { return <AuthGuard><WaterInner /></AuthGuard>; }
