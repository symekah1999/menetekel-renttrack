"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MONTHS, PROPERTY } from "@/lib/config";
import { applyLedger, hasMonthData, loadMonth, loadPayments } from "@/lib/store";
import { loadExpenses } from "@/lib/expensesStore";
import { loadHistory } from "@/lib/history";
import { loadCumulative } from "@/lib/cumulative";
import { monthFacts } from "@/lib/reportData";
import { computeYearReview } from "@/lib/yearReview";
import { useCalm, useCountUp } from "@/lib/motion";
import { canDraw3d, towerWindows } from "@/lib/towerWindows";
import type { Phase } from "@/lib/scene";
import { drawYearCard, shareOrDownload } from "@/lib/reviewImage";
import TowerView from "./TowerView";
import { IconPause, IconPlay, IconShare, IconX } from "./Icons";

interface Shot { key: string; ms: number; month: number; phase: Phase; body: React.ReactNode }

function Count({ to, calm }: { to: number; calm: boolean }) {
  const n = useCountUp(to, calm, 1800);
  return <div className="film-big" aria-label={`KSh ${to.toLocaleString()}`}><small>KSh</small>{n.toLocaleString()}</div>;
}

/** The year as a short film: the building fills month by month, then the figures that matter. */
export default function YearReview({ year, onClose }: { year: number; onClose: () => void }) {
  const calm = useCalm();
  const [three, setThree] = useState(true);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [note, setNote] = useState("");
  const close = useRef<HTMLButtonElement>(null);

  const { rows, facts, r } = useMemo(() => {
    const pays = loadPayments(year);
    const rows = Array.from({ length: 12 }, (_, m) => (hasMonthData(m, year) ? applyLedger(loadMonth(m, year), pays, year, m) : null));
    const facts = rows.map((x, m) => monthFacts(x, pays, year, m, PROPERTY.dueDay));
    const t = loadCumulative(11, year).totals;
    return { rows, facts, r: computeYearReview(facts, loadHistory(), loadExpenses(year), year, PROPERTY.dueDay, t.outstanding, t.unitsOwing) };
  }, [year]);

  const shots: Shot[] = useMemo(() => {
    const open = facts.filter((f) => f.opened);
    const first = open[0]?.month ?? 0, last = open[open.length - 1]?.month ?? 0;
    const out: Shot[] = [{ key: "title", ms: 4200, month: first, phase: "dawn", body: <><div className="review-kicker">{PROPERTY.name}</div><div className="film-title">{year}</div><p className="film-line">The year, month by month.</p></> }];
    open.forEach((f, k) => out.push({
      key: `m${f.month}`, ms: 2600, month: f.month, phase: (["day", "day", "dusk", "night"] as Phase[])[k % 4],
      body: <><div className="film-month">{MONTHS[f.month]}</div><p className="film-line">KSh {f.collected.toLocaleString()} collected · {f.rate}%</p></>,
    }));
    out.push({ key: "total", ms: 5500, month: last, phase: "night", body: <><div className="review-kicker">Collected in {year}</div><Count to={r.collected} calm={calm} /><p className="film-line">{r.rate}% of everything charged over {r.months} month{r.months === 1 ? "" : "s"}{r.payments > 0 ? `, in ${r.payments.toLocaleString()} payments` : ""}.</p></> });
    if (r.best && r.months > 1) out.push({ key: "best", ms: 4500, month: r.best.month, phase: "dusk", body: <><div className="review-kicker">Best month</div><div className="film-title">{MONTHS[r.best!.month]}</div><p className="film-line">{r.best!.rate}% collected.</p></> });
    if (r.star) out.push({ key: "star", ms: 5500, month: last, phase: "night", body: <><div className="review-kicker">On time, every month</div><div className="film-title">{r.star!.count}</div><p className="film-line">{r.star!.names.slice(0, 5).join(", ")}{r.star!.count > 5 ? ` and ${r.star!.count - 5} more` : ""} paid in full by the {PROPERTY.dueDay}th every single month.</p></> });
    if (r.spent > 0) out.push({ key: "net", ms: 5000, month: last, phase: "dusk", body: <><div className="review-kicker">After running costs</div><Count to={r.net} calm={calm} /><p className="film-line">KSh {r.spent.toLocaleString()} went into looking after the building.</p></> });
    out.push({ key: "end", ms: 0, month: last, phase: "dawn", body: <><div className="review-kicker">On to {year + 1}</div><div className="film-title">{r.stillOwed > 0 ? "Nearly there" : "All clear"}</div><p className="film-line">{r.stillOwed > 0 ? `KSh ${r.stillOwed.toLocaleString()} from ${r.unitsOwing} unit${r.unitsOwing === 1 ? "" : "s"} is still to come.` : "Nothing is owed. A clean start."}</p></> });
    return out;
  }, [facts, r, year, calm]);

  const last = shots.length - 1;
  const shot = shots[Math.min(i, last)];
  const auto = !calm && !paused && i < last;
  useEffect(() => { setThree(canDraw3d()); }, []);
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setI((n) => Math.min(last, n + 1)), shot.ms);
    return () => clearTimeout(t);
  }, [auto, i, last, shot.ms]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setI((n) => Math.min(last, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = o; prev?.focus?.(); };
  }, [onClose, last]);

  const windows = useMemo(() => (rows[shot.month] ? towerWindows(rows[shot.month]!, true) : []), [rows, shot.month]);

  async function share() {
    setNote("Preparing the picture…");
    try { await Promise.all([document.fonts.load('700 64px "Bricolage Grotesque Variable"'), document.fonts.load('500 30px "Figtree Variable"')]); } catch { /* fallback fonts */ }
    const c = document.createElement("canvas");
    drawYearCard(c, r, facts, year);
    const res = await shareOrDownload(c, `Menetekel-${year}.png`, `Menetekel ${year}`);
    setNote(res === "downloaded" ? "Saved the picture to your device." : res === "shared" ? "Shared." : "Could not prepare the picture.");
  }

  return (
    <div className="film" role="dialog" aria-modal="true" aria-label={`${year} in review`}>
      {three && <TowerView cinema windows={windows} animKey={shot.key} calm={calm} phase={shot.phase} onFail={() => setThree(false)} />}
      <div className="film-shade" aria-hidden />
      <div className="review-top">
        <div className="review-bars" aria-hidden>{shots.map((s, k) => <i key={s.key} className={k <= i ? "done" : ""}><b /></i>)}</div>
        <div className="review-head"><span>{year} in review</span>
          <span className="row gap-8">
            {!calm && i < last && <button className="btn btn-sm btn-icon" onClick={() => setPaused(!paused)} aria-label={paused ? "Resume" : "Pause"}>{paused ? <IconPlay width={16} height={16} /> : <IconPause width={16} height={16} />}</button>}
            <button ref={close} className="btn btn-sm btn-icon" onClick={onClose} aria-label="Close the review"><IconX width={16} height={16} /></button>
          </span></div>
      </div>
      <div className="film-body" key={shot.key} aria-live="polite">{shot.body}{note && i === last && <p className="film-line small">{note}</p>}</div>
      <div className="film-foot">
        {i === last ? (<><button className="btn" onClick={share}><IconShare /> Share the year</button><button className="btn ghost" onClick={() => { setNote(""); setI(0); }}>Watch again</button></>)
          : (<><button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button><button className="btn ghost" onClick={() => setI(i + 1)}>Next</button></>)}
      </div>
    </div>
  );
}
