"use client";

import { useCallback, useEffect, useState } from "react";
import { FLOORS, MONTHS, unitsForFloor } from "@/lib/config";
import { SYNC_EVENT, pullNewPayments } from "@/lib/cloud";
import { getSupabase } from "@/lib/supabase";
import { api } from "@/lib/api";
import type { EffEntry } from "@/lib/store";

interface Waiting { trans_id: string; amount: number; account: string; payer: string; paid_on: string }

function guess(p: Waiting, rows: EffEntry[]): string {
  const words = p.payer.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const hit = rows.filter((r) => !r.vacant && words.some((w) => r.tenant.toLowerCase().split(/\s+/).includes(w)));
  return hit.length === 1 ? `${hit[0].floor}|${hit[0].unit}` : "";
}

function Row({ p, year, month, rows, done }: { p: Waiting; year: number; month: number; rows: EffEntry[]; done: () => void }) {
  const [to, setTo] = useState(() => guess(p, rows));
  const [guessed] = useState(to !== "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function send(body: object) {
    setBusy(true); setErr("");
    const r = await api("/api/pay/assign", { method: "POST", body: { transId: p.trans_id, ...body } });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    await pullNewPayments(year); done();
  }
  return (
    <li className="card card-flat"><div className="row between gap-8"><div><b>{p.payer || "Unknown payer"}</b><div className="muted small">{p.paid_on} · {p.trans_id} · account &ldquo;{p.account || "blank"}&rdquo;</div></div><b className="ok" style={{ whiteSpace: "nowrap" }}>KSh {p.amount.toLocaleString()}</b></div>
      <div className="row gap-8 wrap mt-12">
        <select className="select grow" style={{ minWidth: 220 }} aria-label="Unit" value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose the unit…</option>
          {FLOORS.map((f) => <optgroup key={f} label={`Floor ${f}`}>{unitsForFloor(f).map((u) => <option key={u.label} value={`${f}|${u.label}`}>Floor {f}, {u.label}{(() => { const t = rows.find((r) => r.floor === f && r.unit === u.label)?.tenant; return t ? ` (${t})` : ""; })()}</option>)}</optgroup>)}</select>
        <button className="btn btn-primary btn-sm" disabled={busy || !to} onClick={() => { const [f, unit] = to.split("|"); send({ floor: Number(f), unit, year, month }); }}>Record for {MONTHS[month]}</button>
        <button className="btn btn-line btn-sm" disabled={busy} onClick={() => confirm("Mark this as not rent? It is left out of every unit.") && send({ ignore: true })}>Not rent</button>
      </div>
      {guessed && <p className="faint tiny mt-8">Suggested from the payer&apos;s name. Check it first.</p>}{err && <p className="small owe mt-8" role="alert">{err}</p>}
    </li>
  );
}

/** Paybill payments whose account number didn't match a unit. */
export default function PaybillInbox({ year, month, rows }: { year: number; month: number; rows: EffEntry[] }) {
  const [list, setList] = useState<Waiting[]>([]);
  const load = useCallback(() => { getSupabase()?.from("paybill").select("trans_id, amount, account, payer, paid_on").in("status", ["new", "waiting"]).order("created_at").limit(50).then(({ data }) => setList((data as Waiting[]) ?? [])); }, []);
  useEffect(() => { load(); window.addEventListener(SYNC_EVENT, load); return () => window.removeEventListener(SYNC_EVENT, load); }, [load]);
  if (!list.length) return null;
  return (
    <section className="card mb-16" aria-labelledby="pb-h"><h2 className="h2 mb-4" id="pb-h">{list.length} Paybill payment{list.length === 1 ? "" : "s"} need{list.length === 1 ? "s" : ""} a unit</h2>
      <p className="muted small mb-12">The account number didn&apos;t match. Choose who paid; it is recorded for the month shown on this page.</p>
      <ul className="stack gap-8" style={{ listStyle: "none" }}>{list.map((p) => <Row key={`${p.trans_id}-${rows.length > 0}`} p={p} year={year} month={month} rows={rows} done={load} />)}</ul></section>
  );
}
