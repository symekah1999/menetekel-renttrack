"use client";

import { useEffect, useRef } from "react";
import type { Tower as TowerEngine, WindowView } from "@/lib/tower";
import { jacarandaInBloom, phaseFor, Phase } from "@/lib/scene";

export interface TowerApi { turn: (r: number) => void; zoom: (k: number) => void; reset: () => void }

/** Mounts the 3D engine in a div and keeps it in step with the figures. */
export default function TowerView({
  windows, animKey, hot, selected = null, calm, cinema = false, phase, api, onPick, onHover, onFail,
}: {
  windows: WindowView[];
  animKey: string;
  hot?: Set<string>;
  selected?: string | null;
  calm: boolean;
  cinema?: boolean;
  phase?: Phase;
  api?: React.RefObject<TowerApi | null>;
  onPick?: (id: string) => void;
  onHover?: (id: string | null, x: number, y: number) => void;
  /** The device could not draw it: show the flat building instead. */
  onFail: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<TowerEngine | null>(null);
  const cb = useRef({ onPick, onHover, onFail });
  cb.current = { onPick, onHover, onFail };
  const latest = useRef({ windows, animKey, selected, phase });
  latest.current = { windows, animKey, selected, phase };
  const shownKey = useRef("");

  useEffect(() => {
    let gone = false;
    let clock: ReturnType<typeof setInterval> | undefined;
    import("@/lib/tower").then(async ({ Tower }) => {
      try { await document.fonts?.load?.('700 40px "Figtree Variable"'); } catch { /* the fallback font will do */ }
      if (gone || !box.current) return;
      const t = new Tower(box.current, {
        calm, cinema,
        onPick: (id) => cb.current.onPick?.(id),
        onHover: (id, x, y) => cb.current.onHover?.(id, x, y),
      });
      engine.current = t;
      box.current.querySelector("canvas")?.addEventListener("webglcontextlost", () => { if (!gone) cb.current.onFail(); });
      const sky = () => { t.setPhase(latest.current.phase ?? phaseFor()); t.setBloom(jacarandaInBloom()); };
      sky();
      clock = setInterval(sky, 5 * 60_000);
      t.setWindows(latest.current.windows, true);
      shownKey.current = latest.current.animKey;
      if (latest.current.selected) t.select(latest.current.selected);
      if (api) api.current = { turn: (r) => t.turn(r), zoom: (k) => t.zoom(k), reset: () => t.reset() };
    }).catch(() => { if (!gone) cb.current.onFail(); });
    return () => {
      gone = true;
      clearInterval(clock);
      engine.current?.dispose();
      engine.current = null;
      if (api) api.current = null;
    };
    // The engine is rebuilt only when the way it moves changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, cinema]);

  const sig = JSON.stringify(windows);
  useEffect(() => {
    engine.current?.setWindows(windows, shownKey.current !== animKey);
    if (engine.current) shownKey.current = animKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, animKey]);
  useEffect(() => { if (hot?.size) engine.current?.celebrate(hot); }, [hot]);
  useEffect(() => { engine.current?.select(selected); }, [selected]);
  useEffect(() => { if (phase) engine.current?.setPhase(phase); }, [phase]);

  return <div className="tower" ref={box} />;
}
