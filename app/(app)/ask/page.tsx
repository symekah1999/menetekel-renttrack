"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { calendarYear, applyLedger, hasMonthData, loadMonth, loadPayments } from "@/lib/store";
import { nairobiClock } from "@/lib/scene";
import { openingBalances } from "@/lib/cumulative";
import { loadExpenses } from "@/lib/expensesStore";
import { REPAIR_LABEL, SHARED, daysOpen, repairsTable } from "@/lib/repairs";
import { buildFacts } from "@/lib/facts";
import { answerLocally } from "@/lib/askLocal";
import { aiAvailable, api } from "@/lib/api";
import AuthGuard from "@/components/AuthGuard";
import { IconArrowRight, IconSparkle } from "@/components/Icons";

interface Turn { role: "user" | "assistant"; text: string; by?: "records" | "ai" | "note" }
const TRY = ["Who still owes this month?", "How much have we collected?", "What is vacant?", "Any open repairs?", "Total arrears"];

function localFacts() {
  const year = calendarYear(), month = nairobiClock().month, pays = loadPayments(year);
  const spent = new Map<number, number>();
  for (const e of loadExpenses(year)) spent.set(e.month, (spent.get(e.month) ?? 0) + e.amount);
  return buildFacts({
    year, month, opening: openingBalances(year),
    rows: Array.from({ length: 12 }, (_, m) => (m <= month && hasMonthData(m, year) ? applyLedger(loadMonth(m, year), pays, year, m) : null)),
    spent: [...spent].map(([m, amount]) => ({ month: m, amount })),
    repairs: repairsTable.load().filter((r) => r.status !== "done").map((r) => ({ where: r.unit === SHARED ? SHARED : `Floor ${r.floor}, ${r.unit}`, title: r.title, status: REPAIR_LABEL[r.status], days: daysOpen(r), urgent: r.urgent })),
  });
}

/** Turn "Floor 2, Unit 3" in an answer into a link to that unit. */
function Linked({ text }: { text: string }) {
  return <>{text.split(/(Floor \d, Unit \d(?:\+\d)?)/g).map((s, i) => {
    const m = s.match(/^Floor (\d), (Unit .+)$/);
    return m ? <Link key={i} className="inline-link" href={`/collect?floor=${m[1]}&unit=${encodeURIComponent(m[2])}`}>{s}</Link> : s;
  })}</>;
}

type Rec = { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start: () => void; stop: () => void };

function AskInner() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState(false);
  const [hearing, setHearing] = useState(false);
  const [canHear, setCanHear] = useState(false);
  const rec = useRef<Rec | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const history = useRef<Turn[]>([]);
  history.current = turns;

  useEffect(() => {
    aiAvailable().then(setAi);
    repairsTable.sync().catch(() => { /* works from what is here */ });
    setCanHear("webkitSpeechRecognition" in window || "SpeechRecognition" in window);
    const first = new URLSearchParams(window.location.search).get("q");
    if (first) { window.history.replaceState(null, "", "/ask"); ask(first); }
    return () => rec.current?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [turns, busy]);

  async function ask(raw: string) {
    const text = raw.trim().slice(0, 1500);
    if (!text) return;
    setQ("");
    const so = [...history.current, { role: "user" as const, text }];
    setTurns(so);
    const here = answerLocally(text, localFacts());
    if (here) return setTurns([...so, { role: "assistant", text: here, by: "records" }]);
    if (!(await aiAvailable())) {
      return setTurns([...so, { role: "assistant", by: "note", text: "I can answer questions about who owes, what was collected, a tenant or unit, vacancies, repairs and running costs. Try one of those. Drafting messages and open-ended questions need the AI helper, which is not switched on yet." }]);
    }
    setBusy(true);
    const r = await api<{ text: string }>("/api/ask", { method: "POST", body: { messages: so.filter((t) => t.by !== "note").map(({ role, text: t }) => ({ role, text: t })) } });
    setBusy(false);
    setTurns([...so, r.ok ? { role: "assistant", text: r.data.text, by: "ai" } : { role: "assistant", text: r.error, by: "note" }]);
  }

  function listen() {
    if (hearing) return rec.current?.stop();
    const W = window as unknown as Record<string, new () => Rec>;
    const r = new (W.SpeechRecognition ?? W.webkitSpeechRecognition)();
    r.lang = "en-KE"; r.interimResults = false;
    r.onresult = (e) => ask(e.results[0][0].transcript);
    r.onend = () => setHearing(false); r.onerror = () => setHearing(false);
    rec.current = r; setHearing(true); r.start();
  }

  return (
    <main className="shell page ask" style={{ maxWidth: 780 }}>
      <h1 className="h1 mb-8">Ask Menetekel</h1>
      <p className="muted mb-16">Ask about the building in your own words.{ai ? " Everyday questions are answered on your phone. Others go to an AI helper with names and figures, but never phone or ID numbers." : ""}</p>
      <div className="ask-log" aria-live="polite">
        {turns.map((t, i) => (
          <div key={i} className={`bubble ${t.role}`}>
            <p><Linked text={t.text} /></p>
            {t.by === "records" && <span className="faint tiny">From your records</span>}
            {t.by === "ai" && <span className="faint tiny row gap-8"><IconSparkle width={13} height={13} /> Written by AI. Check figures before acting on them.
              <button className="linkish tiny" onClick={() => navigator.clipboard?.writeText(t.text)}>Copy</button></span>}
          </div>
        ))}
        {busy && <div className="bubble assistant"><p className="muted">Looking through the records…</p></div>}
        <div ref={end} style={{ scrollMarginBottom: 190 }} />
      </div>
      {turns.length === 0 && <div className="row gap-8 wrap mb-16">{TRY.map((t) => <button key={t} className="btn btn-soft btn-sm" onClick={() => ask(t)}>{t}</button>)}{ai && <button className="btn btn-soft btn-sm" onClick={() => ask("Draft a polite message to anyone more than one month behind")}>Draft a message to late payers</button>}</div>}
      <form className="ask-bar" onSubmit={(e) => { e.preventDefault(); if (!busy) ask(q); }}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder={hearing ? "Listening…" : "Who hasn't paid on floor 3?"} aria-label="Your question" maxLength={1500} />
        {canHear && <button type="button" className={`btn btn-line ${hearing ? "is-on" : ""}`} aria-pressed={hearing} onClick={listen} title="Your browser turns your speech into text, which may use an online service">{hearing ? "Stop" : "Speak"}</button>}
        <button className="btn btn-primary btn-icon" aria-label="Ask" disabled={busy || !q.trim()}><IconArrowRight /></button>
      </form>
    </main>
  );
}
export default function AskPage() { return <AuthGuard><AskInner /></AuthGuard>; }
