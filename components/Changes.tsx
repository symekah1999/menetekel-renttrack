"use client";

import EmptyArt from "@/components/EmptyArt";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { AuditRow, describeChange, joinEdits } from "@/lib/audit";
import { MONTHS } from "@/lib/config";
import NeedsSetup from "./NeedsSetup";

/** Who changed what, written by the database itself so it can't be edited. */
export default function Changes() {
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [state, setState] = useState<"ok" | "setup" | "offline" | "local">("ok");
  const [more, setMore] = useState(200);
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) { setState("local"); return; }
    sb.from("audit").select("id, at, who_email, year, month, floor, unit, field, old, new").order("id", { ascending: false }).limit(more).then(({ data, error }) => {
      if (error) setState(/audit|schema|exist/i.test(error.message) ? "setup" : "offline"); else setRows(joinEdits(data as AuditRow[]));
    });
  }, [more]);
  if (state === "setup") return <NeedsSetup />;
  if (state === "local") return <div className="card"><p className="muted">The history is kept once cloud accounts are set up.</p></div>;
  if (state === "offline") return <div className="card"><p className="muted">The history needs a connection. Try again when you are online.</p></div>;
  if (!rows) return <p className="muted">Loading…</p>;
  if (!rows.length) return <div className="card empty-state"><EmptyArt kind="ledger" /><p className="muted">No changes recorded yet. The history starts from the day the database was updated.</p></div>;
  const day = (s: string) => new Date(s).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });
  return (
    <>
      <ul className="feed-list outlook">
        {rows.map((a, i) => (
          <li key={a.id}>
            {(i === 0 || day(rows[i - 1].at) !== day(a.at)) && <h3 className="h3 feed-day">{day(a.at)}</h3>}
            <div className="feed-row plain"><span className="feed-main"><span className="feed-title">{describeChange(a)}</span>
              <span className="feed-meta">{a.who_email ?? "The server"} · {new Date(a.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" })}{a.floor !== null && a.month !== null ? ` · in ${MONTHS[a.month]} ${a.year}` : ""}</span></span></div>
          </li>
        ))}
      </ul>
      <button className="btn btn-line mt-16" onClick={() => setMore(more + 300)}>Show older</button>
    </>
  );
}
