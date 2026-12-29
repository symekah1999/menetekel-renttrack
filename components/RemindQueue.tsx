"use client";

import { useEffect, useRef, useState } from "react";
import { MONTHS } from "@/lib/config";
import type { Entry } from "@/lib/store";
import { Tone, reminderText, waNumber, waUrl } from "@/lib/reminders";
import { IconAlert, IconChat, IconCheck, IconX } from "./Icons";

export interface RemindItem { e: Entry; balance: number; earlier: number }

/** Works through everyone who owes, one WhatsApp message at a time. You press Send in WhatsApp yourself. */
export default function RemindQueue({ list, year, month, beforeDue, onClose }: { list: RemindItem[]; year: number; month: number; beforeDue: boolean; onClose: () => void }) {
  // Keep the order fixed while working through it, even if a payment lands meanwhile.
  const [people] = useState(() => list.filter((x) => waNumber(x.e.phone)));
  const [without] = useState(() => list.filter((x) => !waNumber(x.e.phone)));
  const [i, setI] = useState(0);
  const [tone, setTone] = useState<Tone>("friendly");
  const [edited, setEdited] = useState<string | null>(null);
  const [opened, setOpened] = useState(0);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const o = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = o; prev?.focus?.(); };
  }, [onClose]);

  const now = people[i];
  const text = now ? edited ?? reminderText(now.e, now.balance, now.earlier, month, year, tone, beforeDue) : "";
  const next = () => { setI((n) => n + 1); setEdited(null); };

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside className="sheet" role="dialog" aria-modal="true" aria-labelledby="rq-t">
        <div className="sheet-head">
          <div>
            <h2 className="h2" id="rq-t">{beforeDue ? "Rent reminders" : "Remind everyone who owes"}</h2>
            <p className="muted small">{MONTHS[month]} {year} · {people.length} with a WhatsApp number</p>
          </div>
          <button ref={close} className="btn btn-line btn-icon" onClick={onClose} aria-label="Close"><IconX /></button>
        </div>

        {now ? (
          <div className="stack gap-16">
            <div className="rq-bar" aria-hidden><i style={{ width: `${(i / people.length) * 100}%` }} /></div>
            <section className="card card-flat stack gap-12">
              <div className="row between gap-8">
                <div><div className="strong">{now.e.tenant || "No name yet"}</div><div className="muted small">Floor {now.e.floor}, {now.e.unit} · {i + 1} of {people.length}</div></div>
                <b className={beforeDue ? "" : "owe"}>KSh {now.balance.toLocaleString()}</b>
              </div>
              {!beforeDue && (
                <div className="seg" role="group" aria-label="Tone">
                  {(["friendly", "firm"] as const).map((t) => <button key={t} aria-pressed={tone === t} onClick={() => { setTone(t); setEdited(null); }}>{t === "friendly" ? "Friendly" : "Firm"}</button>)}
                </div>
              )}
              <label className="field"><span>Message</span>
                <textarea className="input textarea" rows={7} value={text} onChange={(e) => setEdited(e.target.value)} /></label>
            </section>
            <div className="row gap-8" style={{ justifyContent: "flex-end" }}>
              <button className="btn btn-line" onClick={next}>Skip</button>
              <a className="btn btn-primary" target="_blank" rel="noreferrer" href={waUrl(now.e.phone, text)}
                onClick={() => { setOpened((n) => n + 1); setTimeout(next, 400); }}><IconChat /> Open in WhatsApp</a>
            </div>
            <p className="faint tiny">WhatsApp opens with the message ready. Press Send there, then come back here for the next person.</p>
          </div>
        ) : (
          <div className="card card-flat" style={{ textAlign: "center" }}>
            <IconCheck width={28} height={28} className="ok" />
            <h3 className="h2 mt-8 mb-8">That is everyone</h3>
            <p className="muted">{opened === 0 ? "No messages were opened." : `${opened} message${opened === 1 ? " was" : "s were"} opened in WhatsApp.`}</p>
            <button className="btn btn-primary mt-16" onClick={onClose}>Done</button>
          </div>
        )}
        {without.length > 0 && (
          <div className="banner banner-warn mt-16" role="note" style={{ marginBottom: 0 }}>
            <IconAlert /><span>No usable phone number for {without.map((x) => `Floor ${x.e.floor} ${x.e.unit}`).join(", ")}. Add it on the Tenants page.</span>
          </div>
        )}
      </aside>
    </>
  );
}
