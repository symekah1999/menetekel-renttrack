"use client";

import { useEffect, useRef, useState } from "react";

/** A box to sign in with a finger, pen or mouse. Gives back a PNG, or "" when cleared. */
export default function SignaturePad({ label, onChange }: { label: string; onChange: (png: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [signed, setSigned] = useState(false);

  useEffect(() => {
    const c = ref.current!;
    const k = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.clientWidth * k; c.height = c.clientHeight * k;
    const g = c.getContext("2d")!;
    g.scale(k, k);
    g.lineWidth = 2.2; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#161229";
  }, []);

  const at = (e: React.PointerEvent) => { const b = ref.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  function start(e: React.PointerEvent) {
    ref.current!.setPointerCapture(e.pointerId);
    last.current = at(e);
  }
  function move(e: React.PointerEvent) {
    if (!last.current) return;
    const p = at(e), g = ref.current!.getContext("2d")!;
    g.beginPath(); g.moveTo(last.current.x, last.current.y); g.lineTo(p.x, p.y); g.stroke();
    last.current = p;
    if (!signed) setSigned(true);
  }
  function end() {
    if (!last.current) return;
    last.current = null;
    if (signed) onChange(ref.current!.toDataURL("image/png"));
  }
  function clear() {
    const c = ref.current!;
    const g = c.getContext("2d")!;
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore();
    setSigned(false); onChange("");
  }
  return (
    <div className="sigpad">
      <div className="row between"><span className="small strong">{label}</span><button type="button" className="linkish small" onClick={clear} disabled={!signed}>Clear</button></div>
      <canvas ref={ref} aria-label={`${label}: sign here`} role="img" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
    </div>
  );
}
