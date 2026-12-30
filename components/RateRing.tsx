"use client";

import { useEffect, useState } from "react";
import { useCountUp } from "@/lib/motion";

/** The month's collection rate as a ring that fills when it appears. */
export default function RateRing({ value, calm, size = 132 }: { value: number; calm: boolean; size?: number }) {
  const r = 49, c = 2 * Math.PI * r;
  const [shown, setShown] = useState(calm ? value : 0);
  useEffect(() => {
    if (calm) { setShown(value); return; }
    const t = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(t);
  }, [value, calm]);
  const n = useCountUp(value, calm, 1000);
  const pct = Math.max(0, Math.min(100, shown));
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`${value}% of this month's rent collected`}>
      <svg viewBox="0 0 120 120" aria-hidden>
        <defs>
          <linearGradient id="ring-brass" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c9" /><stop offset="0.45" stopColor="#eebd5a" /><stop offset="1" stopColor="#c68a2b" /></linearGradient>
          <radialGradient id="ring-face" cx="0.38" cy="0.62"><stop offset="0" stopColor="#4d35a0" /><stop offset="0.75" stopColor="#2a1a68" /><stop offset="1" stopColor="#1b0f49" /></radialGradient>
        </defs>
        <circle cx="60" cy="60" r="58.500" className="ring-bezel" />
        <circle cx="60" cy="60" r="56.500" fill="url(#ring-face)" />
        <circle cx="60" cy="60" r="40.500" className="ring-ticks" pathLength={100} />
        <circle cx="60" cy="60" r="40.500" className="ring-ticks major" pathLength={10} />
        <circle cx="60" cy="60" r={r} className="ring-track" />
        <circle cx="60" cy="60" r={r} className="ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
        <g className="ring-node" style={{ transform: `rotate(${pct * 3.6}deg)` }}><circle cx={60 + r} cy="60" r="7" fill="url(#ring-brass)" opacity="0.35" /><circle cx={60 + r} cy="60" r="3" fill="#fffbe6" /></g>
      </svg>
      <i className="gyro" aria-hidden /><i className="gyro two" aria-hidden />
      <span className="ring-label" aria-hidden><b>{n}%</b><small>collected</small></span>
    </div>
  );
}
