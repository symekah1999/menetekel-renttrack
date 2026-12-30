"use client";

import { useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import { MONTHS, PROPERTY, TOTAL_UNITS, fmt } from "@/lib/config";
import { currentRents, totalRent } from "@/lib/rents";
import { getActiveYear, whatsAppLink, hasMonthData, monthTotalsFull, stepMonth, switchYear } from "@/lib/store";
import { useCalm, useCountUp, usePaidPulse } from "@/lib/motion";
import { useMonth } from "@/lib/useMonth";
import { unitState, STATUS_LABEL } from "@/lib/status";
import { loadCumulative, earlierBalance } from "@/lib/cumulative";
import AuthGuard from "@/components/AuthGuard";
import { Hud } from "@/components/Drafting";
import PayTrace from "@/components/PayTrace";
import UnitPortrait from "@/components/UnitPortrait";
import MethodCard from "@/components/MethodCard";
import EmptyArt from "@/components/EmptyArt";
import { Stamp } from "@/components/ReceiptSlip";
import { unitId } from "@/components/Building";
import RateRing from "@/components/RateRing";
import { dueState, isBeforeDue } from "@/lib/due";
import BuildingStage from "@/components/BuildingStage";
import { useLivePayments } from "@/lib/live";
import RemindQueue from "@/components/RemindQueue";
import { latestPayments } from "@/lib/activity";

// The review is only downloaded when someone opens it.
const MonthReview = dynamic(() => import("@/components/MonthReview"), { ssr: false });
import { IconChevron, IconChat, IconPhone, IconCoins, IconX, IconArrowRight, IconPlay, IconClock } from "@/components/Icons";

function DashboardPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [selected, setSelected] = useState<string | null>(null);
  const mv = useMonth(month);
  const calm = useCalm();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [vt, setVt] = useState<string | null>(null);

  useEffect(() => {
    const y = getActiveYear();
    setMonth(now.getFullYear() === y ? now.getMonth() : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Opened from search ("Month in review"): show it once the month has loaded.
  const [wantReview, setWantReview] = useState(false);
  useEffect(() => { setWantReview(new URLSearchParams(window.location.search).get("review") === "1"); }, []);
  useEffect(() => {
    if (wantReview && mv.loaded && mv.billed) { setReviewOpen(true); setWantReview(false); }
  }, [wantReview, mv.loaded, mv.billed]);

  const beforeDue = mv.loaded && isBeforeDue(mv.year, month, PROPERTY.dueDay);
  const states = useMemo(
    () => mv.eff.map((e) => ({ e, s: unitState(e, mv.billed, beforeDue) })),
    [mv.eff, mv.billed, beforeDue]
  );
  const [queue, setQueue] = useState(false);
  const back = mv.loaded ? stepMonth(mv.year, month, -1) : null;
  const next = mv.loaded ? stepMonth(mv.year, month, 1) : null;
  function go(to: { year: number; month: number } | null) {
    if (!to) return;
    if (to.year !== mv.year) switchYear(to.year);
    setMonth(to.month);
    setSelected(null);
  }
  const arrived = useLivePayments(mv.loaded ? mv.year : null);
  const cum = useMemo(() => (mv.loaded ? loadCumulative(month, mv.year) : null), [mv.loaded, mv.eff, month, mv.year]);

  const owing = states
    .filter(({ s }) => s.status === "owe" || s.status === "due" || s.status === "part")
    .sort((a, b) => b.s.balance - a.s.balance);
  const sel = states.find(({ e }) => unitId(e.floor, e.unit) === selected) ?? null;
  const t = mv.totals;
  const year = mv.year || PROPERTY.year;
  const earlier = sel && cum ? earlierBalance(cum, sel.e.floor, sel.e.unit, month) : 0;

  const shownPaid = useCountUp(t.paid, calm);
  const recent = useMemo(() => latestPayments(mv.payments, 5), [mv.payments]);
  const hot = usePaidPulse(Object.fromEntries(mv.eff.map((e) => [unitId(e.floor, e.unit), e.paid])), `${mv.year}-${month}`, calm);
  const previousRate = useMemo(
    () => {
      if (!mv.loaded) return null;
      const [y, m] = month > 0 ? [mv.year, month - 1] : [mv.year - 1, 11];
      return hasMonthData(m, y) ? monthTotalsFull(m, y).rate : null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mv.loaded, month, mv.year, mv.eff]
  );

  // The tapped window grows into the unit card where the browser can animate it.
  function choose(id: string) {
    const chosen = selected === id ? null : id;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!calm && chosen && typeof doc.startViewTransition === "function") {
      flushSync(() => setVt(id));
      doc.startViewTransition(() => { flushSync(() => { setSelected(chosen); setVt(null); }); });
    } else {
      setSelected(chosen);
    }
  }

  return (
    <main className="shell page">
      <div className="row between gap-12 mb-16" style={{ flexWrap: "nowrap" }}>
        <div className="month-nav" role="group" aria-label="Month">
          <button className="btn btn-line btn-icon" aria-label="Previous month" disabled={!back} onClick={() => go(back)}>
            <IconChevron dir="left" />
          </button>
          <strong aria-live="polite">{MONTHS[month]} {year}</strong>
          <button className="btn btn-line btn-icon" aria-label="Next month" disabled={!next} onClick={() => go(next)}>
            <IconChevron />
          </button>
        </div>
        <Link href="/collect" className="btn btn-primary btn-pay"><IconCoins /> <span className="hide-sm">Collect rent</span><span className="show-sm">Collect</span></Link>
      </div>

      <section className={`hero-card ${mv.billed ? "" : "is-empty"}`} aria-label="Collection this month">
        <i className="hero-pool" aria-hidden />
        {mv.billed && <PayTrace payments={mv.payments} year={year} month={month} due={t.totalDue} />}
        <Hud>LEDGER // {year}-{String(month + 1).padStart(2, "0")}</Hud>
        {mv.billed ? (
          <>
            <div className="hero-main">
              {(() => { const d = dueState(year, month, PROPERTY.dueDay); return (
                <span className={`due-chip due-${d.kind}`}><IconClock width={15} height={15} /> {d.label}</span>
              ); })()}
              <div className="display-num" aria-label={`KSh ${t.paid.toLocaleString()} collected`}><small aria-hidden>KSh</small><span aria-hidden>{shownPaid.toLocaleString()}</span></div>
              <p className="hero-sub">
                collected of {fmt(t.totalDue)} due · {t.fullyPaid} of {t.occupied} occupied units clear
              </p>
              {cum && cum.totals.outstanding > 0 && (month > 0 || cum.totals.broughtForward !== 0) && (
                <p className="hero-sub soft">
                  {cum.totals.broughtForward !== 0 ? `With balances from ${year - 1}` : `Across ${MONTHS[0]} to ${MONTHS[month]}`}, <Link href="/cumulative" className="hero-link">{fmt(cum.totals.outstanding)} is still outstanding</Link>.
                </p>
              )}
              <div className="hero-actions">
                <button className="btn btn-glass btn-sm" onClick={() => setReviewOpen(true)}><IconPlay width={16} height={16} /> Month in review</button>
                <Link href="/activity" className="btn btn-glass btn-sm only-wide">Recent payments</Link>
              </div>
            </div>
            <RateRing value={t.rate} calm={calm} />
          </>
        ) : (
          <div className="hero-main">
            <span className="due-chip"><IconClock width={15} height={15} /> Due on the {PROPERTY.dueDay}th</span>
            <div className="display-num">Not started</div>
            <p className="hero-sub">
              Nothing has been recorded for {MONTHS[month]} yet. A full month is {fmt(totalRent(currentRents(year, month)))} across {TOTAL_UNITS} units.
            </p>
            <div className="hero-actions"><Link href={`/collect?month=${month}`} className="btn btn-glass btn-sm">Open {MONTHS[month]}</Link></div>
          </div>
        )}
      </section>

      <div className="home-grid">
        <BuildingStage rows={mv.eff} billed={mv.billed} beforeDue={beforeDue} selected={selected} onSelect={choose}
          onClear={() => setSelected(null)} animKey={`${mv.year}-${month}`} hot={hot} vtId={vt} loaded={mv.loaded} />

        <aside className={`card side-card ${sel ? "vt-target" : ""}`} aria-live="polite">
          {mv.billed && <Hud>{sel ? `UNIT // F${sel.e.floor}-${sel.e.unit.replace("Unit ", "U")}` : `OPEN BALANCES // ${owing.length}`}</Hud>}
          {sel ? (
            <>
              <div className="row between gap-12 mb-12">
                <UnitPortrait floor={sel.e.floor} unit={sel.e.unit} status={sel.s.status} size={64} />
                <div className="grow">
                  <h2 className="h2">Floor {sel.e.floor}, {sel.e.unit}</h2>
                  <p className="muted small">{sel.e.tenant || (sel.e.vacant ? "Vacant" : "No tenant name yet")}</p>
                </div>
                <button className="btn btn-line btn-icon" aria-label="Close unit" onClick={() => setSelected(null)}><IconX /></button>
              </div>
              <div className="row between bal-row">
                <span className={`pill pill-${sel.s.status}`}>{STATUS_LABEL[sel.s.status]}</span>
                {(sel.s.status === "paid" || sel.s.status === "owe") && <span className="bal-stamp" aria-hidden><Stamp key={`${sel.e.floor}${sel.e.unit}`} kind={sel.s.status === "paid" ? "paid" : "overdue"} seed={`${sel.e.floor}${sel.e.unit}${month}`} /></span>}
              </div>
              <dl className={`kv balance is-${sel.s.status} mt-16`}>
                <div><dt>Due</dt><dd>{sel.s.due.toLocaleString()}</dd></div>
                <div><dt>Paid</dt><dd className="ok">{sel.s.paid.toLocaleString()}</dd></div>
                <div>
                  <dt>{sel.s.balance < 0 ? "Overpaid" : "Balance"}</dt>
                  <dd className={sel.s.balance > 0 ? "owe" : ""}>{Math.abs(sel.s.balance).toLocaleString()}</dd>
                </div>
              </dl>
              {earlier > 0 && (
                <p className="small muted mt-16">
                  Also owes <b className="owe">{earlier.toLocaleString()}</b> from earlier months.{" "}
                  <Link href="/cumulative" className="inline-link">See the running total</Link>
                </p>
              )}
              <div className="stack gap-8 mt-24">
                <Link className="btn btn-primary"
                  href={`/collect?month=${month}&floor=${sel.e.floor}&unit=${encodeURIComponent(sel.e.unit)}`}>
                  Open unit <IconArrowRight />
                </Link>
                {sel.s.balance > 0 && !sel.e.vacant && (
                  <a className="btn btn-line" target="_blank" rel="noreferrer"
                    href={whatsAppLink(sel.e, sel.s.balance, MONTHS[month], year)}>
                    <IconChat /> WhatsApp reminder
                  </a>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="row between gap-8 mb-8">
                <h2 className="h2">Still to collect</h2>
                {mv.billed && owing.length > 1 && <button className="btn btn-soft btn-sm" onClick={() => setQueue(true)}><IconChat /> Remind all {owing.length}</button>}
              </div>
              {!mv.billed ? (
                <><EmptyArt kind="month" /><p className="muted">Once {MONTHS[month]} is opened, units that still owe will be listed here, largest balance first. Tap any window to see its unit.</p></>
              ) : owing.length === 0 ? (
                <><EmptyArt kind="clear" /><p className="muted">Every occupied unit is clear for {MONTHS[month]}. Nothing to chase. Tap any window to see its unit.</p></>
              ) : (
                <div>
                  {owing.slice(0, 6).map(({ e, s }) => (
                    <div className="attn-item" key={unitId(e.floor, e.unit)}>
                      <div className="with-badge">
                        <UnitPortrait floor={e.floor} unit={e.unit} status={s.status} size={48} />
                        <div>
                        <div className="strong">Floor {e.floor}, {e.unit}</div>
                        <div className="muted small">
                          {e.tenant || "No name yet"}
                          {s.status === "part" ? `, paid ${s.paid.toLocaleString()}` : ""}
                        </div>
                        </div>
                      </div>
                      <div className={`amt ${beforeDue ? "calm" : ""}`}>{s.balance.toLocaleString()}</div>
                      <div className="attn-actions">
                        <Link className="btn btn-soft btn-sm"
                          href={`/collect?month=${month}&floor=${e.floor}&unit=${encodeURIComponent(e.unit)}&prompt=1`}>
                          <IconPhone /> M-Pesa prompt
                        </Link>
                        <a className="btn btn-line btn-sm" target="_blank" rel="noreferrer"
                          href={whatsAppLink(e, s.balance, MONTHS[month], year)}>
                          <IconChat /> Remind
                        </a>
                      </div>
                    </div>
                  ))}
                  {owing.length > 6 && <p className="muted small mt-12">and {owing.length - 6} more on the Collect page.</p>}
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {recent.length > 0 && (
        <section className="card mt-16 recent" aria-labelledby="recent-h">
          <div className="row between wrap gap-8 mb-8">
            <h2 className="h2" id="recent-h">Recent payments</h2>
            <Link href="/activity" className="inline-link">See all activity</Link>
          </div>
          <ul className="recent-list">
            {recent.map((p) => {
              const e = mv.eff.find((r) => r.floor === p.floor && r.unit === p.unit);
              return (
                <li key={p.id}>
                  <Link href={`/collect?month=${p.month}&floor=${p.floor}&unit=${encodeURIComponent(p.unit)}`} className="recent-row">
                    <MethodCard source={p.source} size={42} />
                    <span className="recent-main">
                      <span className="strong">{(p.month === month && e?.tenant) || `Floor ${p.floor}, ${p.unit}`}</span>
                      <span className="faint small">Floor {p.floor}, {p.unit} · {p.paidOn} · {p.source === "stk" ? "M-Pesa prompt" : p.source === "c2b" ? "Paybill" : p.source === "csv" ? "Statement" : p.source === "reversal" ? "Reversal" : "By hand"}</span>
                    </span>
                    <span className={`recent-amt ${p.amount < 0 ? "owe" : "ok"}`}>{p.amount < 0 ? "−" : "+"}{Math.abs(p.amount).toLocaleString()}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {arrived && (
        <div className="live-toast" role="status" key={arrived.id}>
          <span className="live-dot" aria-hidden /><span><b>KSh {arrived.amount.toLocaleString()}</b> just came in from {arrived.name}</span>
        </div>
      )}
      {queue && cum && (
        <RemindQueue year={year} month={month} beforeDue={beforeDue} onClose={() => setQueue(false)}
          list={owing.map(({ e, s }) => ({ e, balance: s.balance, earlier: Math.max(0, earlierBalance(cum, e.floor, e.unit, month)) }))} />
      )}
      {reviewOpen && (
        <MonthReview year={mv.year} month={month} rows={mv.eff} payments={mv.payments.filter((p) => p.month === month)}
          dueDay={PROPERTY.dueDay} previousRate={previousRate} onClose={() => setReviewOpen(false)} />
      )}
    </main>
  );
}

export default function Page() {
  return (
    <AuthGuard>
      <DashboardPage />
    </AuthGuard>
  );
}
