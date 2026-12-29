"use client";

import { useEffect, useRef, useState } from "react";
import { SYNC_EVENT, pullNewPayments } from "./cloud";
import { loadMonth, loadPayments } from "./store";
import type { Payment } from "./ledger";

const EVERY_MS = 20_000;
export interface Arrival { id: string; amount: number; name: string }

/** Money that was not in `known`: new payments, never reversals. */
export function newArrivals(known: Set<string>, list: Payment[]): Payment[] {
  return list.filter((p) => p.source !== "reversal" && p.amount > 0 && !known.has(p.id));
}

/**
 * While this screen is open, look for payments recorded elsewhere (another
 * phone, or an M-Pesa prompt that has just been paid) and announce the latest.
 */
export function useLivePayments(year: number | null): Arrival | null {
  const known = useRef<{ year: number; ids: Set<string> } | null>(null);
  const [arrival, setArrival] = useState<Arrival | null>(null);

  useEffect(() => {
    if (year === null) return;
    known.current = { year, ids: new Set(loadPayments(year).map((p) => p.id)) };
    let hide: ReturnType<typeof setTimeout> | undefined;

    const look = () => {
      const k = known.current;
      if (!k || k.year !== year) return;
      const list = loadPayments(year);
      const fresh = newArrivals(k.ids, list);
      for (const p of list) k.ids.add(p.id);
      const p = fresh[fresh.length - 1];
      if (!p) return;
      const e = loadMonth(p.month, year).find((r) => r.floor === p.floor && r.unit === p.unit);
      setArrival({ id: p.id, amount: p.amount, name: e?.tenant || `Floor ${p.floor}, ${p.unit}` });
      clearTimeout(hide);
      hide = setTimeout(() => setArrival(null), 6000);
    };
    const poll = () => { if (!document.hidden && navigator.onLine) pullNewPayments(year).catch(() => { /* try again next time */ }); };

    const t = setInterval(poll, EVERY_MS);
    window.addEventListener(SYNC_EVENT, look);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(t); clearTimeout(hide);
      window.removeEventListener(SYNC_EVENT, look);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [year]);

  return arrival;
}
