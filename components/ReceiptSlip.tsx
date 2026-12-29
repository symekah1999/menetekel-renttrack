import { useId } from "react";

export type StampKind = "paid" | "part" | "reversed";
const STAMP: Record<StampKind, string> = { paid: "Paid", part: "Part-paid", reversed: "Reversed" };

/** The seal pressed into the paper: no ink, only the light on its edges. */
function Seal() {
  const id = useId();
  return (
    <svg className="slip-seal" viewBox="0 0 100 100" aria-hidden focusable="false">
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
export default function ReceiptSlip({ amount, stamp, rows, foot }: {
  amount: number; stamp: StampKind; rows: [string, string][]; foot?: string;
}) {
  return (
    <div className="slip-roll">
      <div className="slip-clip">
        <div className="slip">
          <div className="slip-paper">
            <Seal />
            <p className="slip-name">Menetekel Apartments</p>
            <p className="slip-amt"><small>KSh</small>{amount < 0 ? "−" : ""}{Math.abs(amount).toLocaleString()}</p>
            <dl className="slip-rows">
              {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {foot && <p className="slip-foot">{foot}</p>}
            <span className={`stamp stamp-${stamp}`}>{STAMP[stamp]}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
