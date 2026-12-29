"use client";

import { useLayoutEffect, useRef } from "react";

const SPRING = "linear(0, 0.012 1%, 0.05 2.2%, 0.19 4.8%, 0.62 11.5%, 0.86 16%, 1.02 20.6%, 1.045 25%, 1.03 34%, 1.004 46%, 1)";

/**
 * When `key` changes (a filter, say), whatever stays on the page slides from
 * its old place to its new one and whatever is new settles in. Looks only.
 */
export function useGlide<T extends HTMLElement>(key: string, calm: boolean) {
  const box = useRef<T>(null);
  const seen = useRef<{ key: string; at: Map<Element, [number, number]> } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) { seen.current = null; return; }
    const kids = [...el.children] as HTMLElement[];
    const at = new Map<Element, [number, number]>(kids.map((k) => [k, [k.offsetLeft, k.offsetTop]]));
    const was = seen.current;
    seen.current = { key, at };
    if (!was || was.key === key || calm || !el.animate) return;
    kids.slice(0, 40).forEach((k, i) => {
      const a = was.at.get(k), b = at.get(k)!;
      try {
        if (!a) k.animate([{ opacity: 0, transform: "scale(0.96)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: Math.min(i, 10) * 18, easing: "cubic-bezier(0.22,0.9,0.28,1)", fill: "backwards" });
        else if (a[0] !== b[0] || a[1] !== b[1]) k.animate([{ transform: `translate(${a[0] - b[0]}px, ${a[1] - b[1]}px)` }, { transform: "none" }], { duration: 650, easing: SPRING });
      } catch { /* an older browser without this easing: things simply appear in place */ }
    });
  });
  return box;
}
