"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MONTHS, PROPERTY, TOTAL_UNITS } from "@/lib/config";
import { SYNC_EVENT } from "@/lib/cloud";
import { nairobiClock } from "@/lib/scene";
import { calendarYear, blankMonth, computeTotals, hasMonthData, applyLedger, loadMonth, loadPayments } from "@/lib/store";
import { isBeforeDue } from "@/lib/due";
import { loadHistory } from "@/lib/history";
import { MIN_MONTHS, backtest, forecastMonth } from "@/lib/forecast";
import { findOddities } from "@/lib/anomalies";
import { simulateYear, vacanciesToCancel } from "@/lib/simulate";
import { currentRents } from "@/lib/rents";
import { MRI_DEFAULT_RATE } from "@/lib/tax";
import { loadExpenses } from "@/lib/expensesStore";
import AuthGuard from "@/components/AuthGuard";
import Intro from "@/components/Intro";
import { IconAlert, IconCheck, IconChevron, IconClock } from "@/components/Icons";

const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString()}`;

/** Forecasts are shown to the nearest 500: anything finer would look more certain than it is. */
const about = (n: number) => `KSh ${(Math.round(n / 500) * 500).toLocaleString()}`;

function useOutlook() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setTick(1);
    const bump = () => setTick((t) => t + 1);
    window.addEventListener(SYNC_EVENT, bump);
    return () => window.removeEventListener(SYNC_EVENT, bump);
  }, []);
  return useMemo(() => {
    if (!tick) return null;
    const cy = calendarYear(), cm = nairobiClock().month;
    // Until the due day has passed look at this month, then at the next one.
    const ahead = !isBeforeDue(cy, cm, PROPERTY.dueDay);
    const year = ahead && cm === 11 ? cy + 1 : cy, month = ahead ? (cm + 1) % 12 : cm;
    const opened = hasMonthData(month, year);
    const rows = applyLedger(opened ? loadMonth(month, year) : blankMonth(month, year), loadPayments(year), year, month);
    const history = loadHistory();
    const latest = [...history].reverse().find((h) => h.year * 12 + h.month <= cy * 12 + cm) ?? null;
    // "Today" for the simulator: the last year's finished months, as they went.
    const done = history.filter((h) => h.year * 12 + h.month < cy * 12 + cm).slice(-12);
    const totals = done.map((h) => computeTotals(h.rows));
    const charged = totals.reduce((s, t) => s + t.totalDue, 0), paid = totals.reduce((s, t) => s + t.paid, 0);
    const spent = done.reduce((s, h) => s + loadExpenses(h.year).filter((e) => e.month === h.month).reduce((a, e) => a + e.amount, 0), 0);
    return {
      year, month, opened,
      forecast: forecastMonth(history, rows, year, month, PROPERTY.dueDay),
      test: backtest(history, cy, cm, PROPERTY.dueDay),
      odd: latest ? { year: latest.year, month: latest.month, list: findOddities(history, latest.year, latest.month) } : null,
      base: {
        rents: Object.values(currentRents(year, month)).map(Number),
        vacant: rows.filter((r) => r.vacant).length,
        collectPct: charged > 0 ? Math.max(50, Math.min(100, Math.round((paid / charged) * 100))) : 95,
        expenses: done.length ? Math.round(spent / done.length) : 0,
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);
}

type Data = NonNullable<ReturnType<typeof useOutlook>>;

function Range({ label, r, due }: { label: string; r: { expected: number; low: number; high: number }; due: number }) {
  const at = (n: number) => `${due > 0 ? (n / due) * 100 : 0}%`;
  return (
    <div className="fc">
      <div className="row between gap-8"><span className="muted small">{label}</span><span className="faint tiny">{ksh(due)} due</span></div>
      <div className="fc-num"><small>about</small> {about(r.expected)}</div>
      <div className="fc-bar" aria-hidden><i style={{ left: at(r.low), width: `calc(${at(r.high)} - ${at(r.low)})` }} /><b style={{ left: at(r.expected) }} /></div>
      <p className="muted small">Most likely between {about(r.low)} and {r.high >= due ? "all of it" : about(r.high)}</p>
    </div>
  );
}

function ForecastCard({ d }: { d: Data }) {
  const f = d.forecast;
  const late = f.units.filter((u) => u.onTime < 0.5).slice(0, 6);
  return (
    <section className="card mb-24" aria-labelledby="fc-h">
      <h2 className="h2 mb-4" id="fc-h">What to expect in {MONTHS[d.month]} {d.year}</h2>
      {!f.ready ? (
        <p className="muted">
          The forecast needs {MIN_MONTHS} finished months with dated payments, and has {f.monthsUsed} so far. It learns from payments recorded in the app
          (M-Pesa prompts, statement imports and payments entered with a date), so it will appear here by itself.
        </p>
      ) : (
        <>
          <p className="muted small mb-16">Worked out from how each tenant paid in the last {f.monthsUsed} months.{!d.opened && " Rent only, because water has not been added yet."}</p>
          <div className="fc-grid">
            <Range label={`By the ${PROPERTY.dueDay}th`} r={f.byDue} due={f.due} />
            <Range label="By the end of the month" r={f.byEnd} due={f.due} />
          </div>
          <h3 className="h3 mt-24 mb-8">Likely to need a nudge</h3>
          {late.length === 0 ? <p className="muted">Nobody stands out. Everyone has paid on time more often than not.</p> : (
            <ul className="feed-list">
              {late.map((u) => (
                <li key={`${u.floor}${u.unit}`}>
                  <Link className="feed-row" href={`/collect?month=${d.month}&floor=${u.floor}&unit=${encodeURIComponent(u.unit)}`}>
                    <span className="feed-ic sev-medium" aria-hidden><IconClock /></span>
                    <span className="feed-main"><span className="feed-title">{u.tenant || "No name yet"}</span>
                      <span className="feed-meta">Floor {u.floor}, {u.unit} · {u.seenMonths > 0 ? `paid in full by the ${PROPERTY.dueDay}th in ${u.onTimeMonths} of ${u.seenMonths} month${u.seenMonths === 1 ? "" : "s"}` : "new here, so this is the building's average"}</span></span>
                    <b>{ksh(u.due)}</b><IconChevron className="feed-go" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {d.test && (
            <p className={`banner mt-16 ${d.test.inside ? "banner-ok" : "banner-warn"}`} style={{ marginBottom: 0 }}>
              {d.test.inside ? <IconCheck /> : <IconAlert />}
              <span>Tested on {MONTHS[d.test.month]}: it would have said about {about(d.test.predicted)} by the {PROPERTY.dueDay}th, and {ksh(d.test.actual)} came in{d.test.inside ? ", inside its range." : ", outside its range. Treat this month's figure with care."}</span>
            </p>
          )}
          <p className="faint tiny mt-12">A guide, not a promise. Past habits can&apos;t see a lost job or a school-fees month.</p>
        </>
      )}
    </section>
  );
}

function OddCard({ d }: { d: Data }) {
  if (!d.odd) return null;
  return (
    <section className="card mb-24" aria-labelledby="odd-h">
      <h2 className="h2 mb-4" id="odd-h">Worth a second look</h2>
      <p className="muted small mb-16">Figures in {MONTHS[d.odd.month]} {d.odd.year} that are unusual for the unit. Most turn out to be innocent.</p>
      {d.odd.list.length === 0 ? <p className="row gap-8"><IconCheck className="ok" /> Nothing unusual found.</p> : (
        <ul className="feed-list">
          {d.odd.list.map((o) => (
            <li key={o.id}><Link className="feed-row" href={o.href}>
              <span className="feed-ic sev-medium" aria-hidden><IconAlert /></span>
              <span className="feed-main"><span className="feed-title">{o.title}</span><span className="feed-meta">{o.detail}</span></span>
              <IconChevron className="feed-go" aria-hidden />
            </Link></li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Slider({ label, value, min, max, step = 1, show, onChange }: { label: string; value: number; min: number; max: number; step?: number; show: string; onChange: (n: number) => void }) {
  return (
    <label className="slide"><span className="row between"><span>{label}</span><b>{show}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => onChange(+e.target.value)} /></label>
  );
}

function Simulator({ d }: { d: Data }) {
  const start = { rentPct: 0, vacant: d.base.vacant, collectPct: d.base.collectPct, expenses: d.base.expenses };
  const [x, setX] = useState(start);
  const set = (p: Partial<typeof start>) => setX((o) => ({ ...o, ...p }));
  const now = simulateYear({ rents: d.base.rents, taxPct: MRI_DEFAULT_RATE, ...start });
  const input = { rents: d.base.rents, taxPct: MRI_DEFAULT_RATE, ...x };
  const then = simulateYear(input);
  const diff = then.net - now.net;
  const spare = vacanciesToCancel(input);
  const max = Math.max(now.net, then.net, 1);
  return (
    <section className="card mb-24" aria-labelledby="sim-h">
      <div className="row between gap-8 mb-4"><h2 className="h2" id="sim-h">What if?</h2><button className="btn btn-line btn-sm" onClick={() => setX(start)}>Reset</button></div>
      <p className="muted small mb-16">Move the sliders to see a full year. It starts from how things are today, and changes nothing in your records.</p>
      <div className="sim">
        <div className="stack gap-16">
          <Slider label="Change all rents by" value={x.rentPct} min={-10} max={30} show={`${x.rentPct > 0 ? "+" : ""}${x.rentPct}%`} onChange={(rentPct) => set({ rentPct })} />
          <Slider label="Units standing empty" value={x.vacant} min={0} max={15} show={`${x.vacant} of ${TOTAL_UNITS}`} onChange={(vacant) => set({ vacant })} />
          <Slider label="Rent actually collected" value={x.collectPct} min={50} max={100} show={`${x.collectPct}%`} onChange={(collectPct) => set({ collectPct })} />
          <Slider label="Running costs a month" value={x.expenses} min={0} max={Math.max(100_000, d.base.expenses * 2)} step={500} show={ksh(x.expenses)} onChange={(expenses) => set({ expenses })} />
        </div>
        <div>
          <span className="muted small">Left at the end of the year</span>
          <div className="fc-num" aria-live="polite">{then.net < 0 ? "−" : ""}{ksh(Math.abs(then.net))}</div>
          <p className={`strong mb-12 ${diff > 0 ? "ok" : diff < 0 ? "owe" : "muted"}`}>{diff === 0 ? "The same as today" : `${ksh(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than today`}</p>
          <div className="sim-bars" aria-hidden>
            <span>Today</span><i style={{ width: `${Math.max(0, (now.net / max) * 100)}%` }} />
            <span>What if</span><i className="b" style={{ width: `${Math.max(0, (then.net / max) * 100)}%` }} />
          </div>
          <dl className="kv mt-16">
            <div><dt>Rent received</dt><dd>{then.received.toLocaleString()}</dd></div>
            <div><dt>Rental income tax ({MRI_DEFAULT_RATE}%)</dt><dd>{then.taxNote ? "—" : then.tax.toLocaleString()}</dd></div>
            <div><dt>Running costs</dt><dd>{then.expenses.toLocaleString()}</dd></div>
          </dl>
          {then.taxNote && <p className="faint tiny mt-8">This income is {then.taxNote} the range the monthly rental tax covers, so tax is left out. Check with KRA how it would be taxed.</p>}
          {spare !== null && spare > 0 && (
            <p className="small mt-12">The rise is worth it only if fewer than <b>{spare < 1 ? "one more unit" : `${Math.ceil(spare)} more units`}</b> would stand empty because of it{spare >= 1 && !Number.isInteger(spare) ? ` (the break-even is ${spare.toFixed(1)})` : ""}.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function OutlookInner() {
  const d = useOutlook();
  return (
    <main className="shell page outlook" style={{ maxWidth: 980 }}>
      <h1 className="h1 mb-8">Outlook</h1>
      <div className="mb-16"><Intro>What next month is likely to bring, figures worth checking, and what would happen if you changed something.</Intro></div>
      {d && <><ForecastCard d={d} /><OddCard d={d} /><Simulator d={d} /></>}
    </main>
  );
}

export default function OutlookPage() { return <AuthGuard><OutlookInner /></AuthGuard>; }
