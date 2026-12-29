"use client";

import { flushSync } from "react-dom";

type VT = { ready: Promise<unknown>; finished: Promise<unknown>; updateCallbackDone: Promise<unknown> };

/**
 * Open a panel out of the thing that was tapped: it grows from there into
 * place. Without browser support, or in Calm mode, the panel just opens.
 */
export function morph(from: Element | null | undefined, calm: boolean, open: () => void): void {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => VT };
  if (calm || !from || typeof doc.startViewTransition !== "function") { open(); return; }
  const el = from as HTMLElement, root = document.documentElement;
  el.style.setProperty("view-transition-name", "ledger");
  root.setAttribute("data-morph", "");
  let opened = false;
  const once = () => { if (!opened) { opened = true; flushSync(open); } };
  const done = () => { el.style.removeProperty("view-transition-name"); root.removeAttribute("data-morph"); };
  try {
    const t = doc.startViewTransition(() => { el.style.removeProperty("view-transition-name"); once(); });
    t.ready.catch(() => {}); t.updateCallbackDone.catch(once); t.finished.then(done, done);
  } catch { once(); done(); }
}
