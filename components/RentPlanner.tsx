"use client";

import { useMemo, useState } from "react";
import { FLOORS, MONTHS, fmt, unitsForFloor } from "@/lib/config";
import { calendarYear, hasMonthData } from "@/lib/store";
import { nairobiClock } from "@/lib/scene";
import { currentRents, rentKey, setRentsFrom, totalRent } from "@/lib/rents";
import { RentPlan, plannedRentsFor, raised, readPlans } from "@/lib/rentPlan";
import { writeSetting } from "@/lib/settingsStore";
import { tenantsAsOf } from "@/lib/tenants";
import { nairobiDate } from "@/lib/ledger";
import Fold from "./Fold";
import { IconCheck, IconDownload } from "./Icons";

/** Plan a rent change for a coming month and print the notice for every tenant. */
export default function RentPlanner({ onDone }: { onDone: (msg: string) => void }) {
  const cy = calendarYear(), cm = nairobiClock().month;
  const choices = Array.from({ length: 12 }, (_, i) => { const x = cy * 12 + cm + 1 + i; return { year: Math.floor(x / 12), month: x % 12 }; });
  const [at, setAt] = useState(Math.min(2, choices.length - 1));
  const [kind, setKind] = useState<"pct" | "ksh">("pct");
  const [value, setValue] = useState("5");
  const [round, setRound] = useState(100);
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [plans, setPlans] = useState<RentPlan[]>(() => (typeof window === "undefined" ? [] : readPlans()));
  const when = choices[at];

  const now = useMemo(() => ({ ...currentRents(cy, cm) }), [cy, cm]);
  // What the rent will be just before this change, counting any earlier plan.
  const before = useMemo(() => ({ ...now, ...plannedRentsFor(plans.filter((p) => p.year * 12 + p.month < when.year * 12 + when.month), when.year, when.month, { year: cy, month: cm }) }), [now, plans, when.year, when.month, cy, cm]);
  const next = useMemo(() => Object.fromEntries(Object.entries(before).map(([k, r]) => [k, skip.has(k) ? r : raised(r, { kind, value: Number(value) || 0 }, round)])), [before, skip, kind, value, round]);
  const changed = Object.keys(next).filter((k) => next[k] !== before[k]);
  const upcoming = plans.filter((p) => p.year * 12 + p.month > cy * 12 + cm).sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month));

  async function store(list: RentPlan[]) { setPlans(list); await writeSetting("rentPlans", list); }
  async function save() {
    const rents = Object.fromEntries(changed.map((k) => [k, next[k]]));
    if (!confirm(`Change ${changed.length} rent${changed.length === 1 ? "" : "s"} from ${MONTHS[when.month]} ${when.year}?\n\nNothing changes until then. Check that tenants get the notice your agreement and the law ask for.`)) return;
    await store([...plans.filter((p) => !(p.year === when.year && p.month === when.month)), { id: crypto.randomUUID(), year: when.year, month: when.month, rents }]);
    // If that month was already opened, its rents are changed there too.
    if (hasMonthData(when.month, when.year)) setRentsFrom(when.year, when.month, { ...currentRents(when.year, when.month), ...rents });
    onDone(`Planned: ${changed.length} rent${changed.length === 1 ? "" : "s"} change from ${MONTHS[when.month]} ${when.year}. Remember to give out the notices.`);
  }
  async function letters(y: number, m: number, rents: Record<string, number>, from: Record<string, number>) {
    const people = tenantsAsOf(cy, cm);
    const list = Object.keys(rents).flatMap((k) => { const [f, unit] = k.split("|"); const d = people.get(k); return d && !d.vacant && rents[k] !== from[k] ? [{ floor: Number(f), unit, tenant: d.tenant, from: from[k], to: rents[k] }] : []; });
    if (!list.length) return onDone("Nobody to write to: those units are vacant or unchanged.");
    const { downloadRentLetters } = await import("@/lib/letters");
    downloadRentLetters(list, y, m, nairobiDate());
  }

  return (
    <Fold id="rentplan" title="Plan a rent change" hint="Set it now, print the notices, and it applies by itself">
      {upcoming.map((p) => (
        <div className="banner" key={p.id}><span className="grow">{Object.keys(p.rents).length} rent{Object.keys(p.rents).length === 1 ? "" : "s"} change from <b>{MONTHS[p.month]} {p.year}</b>.</span>
          <button className="btn btn-line btn-sm" onClick={() => letters(p.year, p.month, p.rents, now)}><IconDownload /> Notices</button>
          {!hasMonthData(p.month, p.year) && <button className="btn btn-line btn-sm" onClick={() => { if (confirm("Cancel this planned change?")) store(plans.filter((x) => x.id !== p.id)); }}>Cancel</button>}</div>
      ))}
      <div className="row gap-8 wrap mb-16">
        <label className="field grow" style={{ minWidth: 170 }}><span>Starting from</span><select className="select" value={at} onChange={(e) => setAt(+e.target.value)}>{choices.map((c, i) => <option key={i} value={i}>{MONTHS[c.month]} {c.year}</option>)}</select></label>
        <label className="field" style={{ width: 130 }}><span>Raise by</span><input className="input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.-]/g, ""))} /></label>
        <label className="field" style={{ width: 100 }}><span>In</span><select className="select" value={kind} onChange={(e) => setKind(e.target.value as "pct" | "ksh")}><option value="pct">%</option><option value="ksh">KSh</option></select></label>
        <label className="field" style={{ width: 150 }}><span>Round to nearest</span><select className="select" value={round} onChange={(e) => setRound(+e.target.value)}><option value={100}>100</option><option value={50}>50</option><option value={1}>Don&apos;t round</option></select></label>
      </div>
      <p className="small muted mb-8">Tap a unit to leave it out.</p>
      {FLOORS.map((f) => (
        <div className="row gap-8 wrap mb-8" key={f}><span className="faint small" style={{ width: 52 }}>Floor {f}</span>
          {unitsForFloor(f).map((u) => { const k = rentKey(f, u.label); return (
            <button key={k} type="button" className={`rp ${skip.has(k) ? "off" : ""}`} aria-pressed={!skip.has(k)} aria-label={`Floor ${f}, ${u.label}: ${before[k]} to ${next[k]}`}
              onClick={() => setSkip((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })}><b>{u.label.replace("Unit ", "")}</b><span>{next[k].toLocaleString()}</span></button>); })}</div>
      ))}
      <p className="small muted mt-16 mb-16">Building total <b className="ok">{fmt(totalRent(next))}</b> a month (now {fmt(totalRent(before))}).</p>
      <div className="row gap-8 wrap">
        <button className="btn btn-primary" disabled={!changed.length} onClick={save}><IconCheck /> Save the plan</button>
        <button className="btn btn-line" disabled={!changed.length} onClick={() => letters(when.year, when.month, next, before)}><IconDownload /> Notices (PDF)</button>
      </div>
    </Fold>
  );
}
