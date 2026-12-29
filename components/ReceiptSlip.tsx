import { useId } from "react";

export type StampKind = "paid" | "part" | "reversed" | "overdue";
const STAMP: Record<StampKind, string> = { paid: "Paid in full", part: "Partial", reversed: "Reversed", overdue: "Overdue" };

/** An ink stamp. No two land at quite the same angle, but the same one always lands the same way. */
export function Stamp({ kind, seed }: { kind: StampKind; seed: string }) {
  const h = [...seed].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7);
  return <span className={`stamp stamp-${kind}`} style={{ ["--r" as string]: `${-4 - (h % 80) / 10}deg` }}>{STAMP[kind]}</span>;
}

/** The seal pressed into the paper: no ink, only the light on its edges. */
function Seal({ foil }: { foil: boolean }) {
  const id = useId();
  return (
    <svg className={`slip-seal ${foil ? "foil" : ""}`} viewBox="0 0 100 100" aria-hidden focusable="false">
      <defs><path id={id} d="M50 50m-34 0a34 34 0 1 1 68 0a34 34 0 1 1-68 0" /></defs>
      {["hi", "lo"].map((k) => (
        <g key={k} className={k}>
          <circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="43" strokeDasharray="1.500 2.400" /><circle cx="50" cy="50" r="28" />
          <text><textPath href={`#${id}`} textLength="208">MENETEKEL APARTMENTS NAIROBI</textPath></text>
          <path d="M40 64V38l12-4v30M52 42l8 3v19M36 64h28M44 43h4M44 49h4M44 55h4" />
        </g>
      ))}
    </svg>
  );
}

/**
 * One payment as a paper slip. It shows what is already on record and changes
 * nothing. The official document is still the Receipt PDF.
 */
export default function ReceiptSlip({ amount, stamp, rows, foot, serial, fresh = false }: {
  amount: number; stamp: StampKind; rows: [string, string][]; foot?: string;
  /** The record's own number, pressed into the paper. */
  serial?: string;
  /** Just recorded: the stamp comes down hard. */
  fresh?: boolean;
}) {
  return (
    <div className={`slip-roll ${fresh ? "is-fresh" : ""}`}>
      <div className="slip-clip">
        <div className="slip">
          <div className="slip-paper">
            <span className="slip-micro" aria-hidden>{"MENETEKEL APARTMENTS NAIROBI ".repeat(9)}</span>
            <Seal foil={stamp === "paid"} />
            <p className="slip-name">Menetekel Apartments</p>
            {serial && <p className="slip-serial">No. {serial}</p>}
            <p className="slip-amt"><small>KSh</small>{amount < 0 ? "−" : ""}{Math.abs(amount).toLocaleString()}</p>
            <dl className="slip-rows">
              {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {foot && <p className="slip-foot">{foot}</p>}
            <Stamp kind={stamp} seed={rows.map((r) => r[1]).join("")} />
          </div>
        </div>
      </div>
    </div>
  );
}
