"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { EffEntry } from "@/lib/store";
import { STATUS_LABEL, unitState } from "@/lib/status";
import { useCalm } from "@/lib/motion";
import { PHASE_LABEL, phaseFor } from "@/lib/scene";
import { canDraw3d, towerWindows } from "@/lib/towerWindows";
import Building, { unitId } from "./Building";
import Scene from "./Scene";
import TowerView, { TowerApi } from "./TowerView";
import { IconBuilding, IconChevron } from "./Icons";

const KEY = "menetekel:view";

/** The building on the dashboard: in 3D where the device can draw it, flat otherwise or by choice. */
export default function BuildingStage({
  rows, billed, beforeDue, selected, onSelect, onClear, animKey, hot, vtId, loaded,
}: {
  rows: EffEntry[]; billed: boolean; beforeDue: boolean; selected: string | null;
  onSelect: (id: string) => void; onClear: () => void; animKey: string; hot: Set<string>; vtId: string | null; loaded: boolean;
}) {
  const calm = useCalm();
  const [able, setAble] = useState<boolean | null>(null);
  const [choice, setChoice] = useState<"3d" | "flat" | null>(null);
  const [tip, setTip] = useState<{ id: string; x: number; y: number } | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const api = useRef<TowerApi | null>(null);

  useEffect(() => {
    setAble(canDraw3d());
    try { const v = localStorage.getItem(KEY); if (v === "3d" || v === "flat") setChoice(v); } catch { /* ignore */ }
  }, []);
  function choose(v: "3d" | "flat") {
    setChoice(v); setTip(null);
    try { localStorage.setItem(KEY, v); } catch { /* ignore */ }
  }

  const three = able === true && (choice ?? (calm ? "flat" : "3d")) === "3d";
  const windows = useMemo(() => towerWindows(rows, billed, beforeDue), [rows, billed, beforeDue]);
  const find = (id: string | null) => rows.find((e) => unitId(e.floor, e.unit) === id);
  const describe = (e: EffEntry) => {
    const s = unitState(e, billed, beforeDue);
    return `${STATUS_LABEL[s.status]}${!e.vacant && billed && s.balance > 0 ? ` · KSh ${s.balance.toLocaleString()} to pay` : ""}`;
  };
  const hovered = tip ? find(tip.id) : null;

  const toggle = able && (
    <div className="seg view-seg" role="group" aria-label="Building view">
      <button aria-pressed={three} onClick={() => choose("3d")}>3D</button>
      <button aria-pressed={!three} onClick={() => choose("flat")}>Flat</button>
    </div>
  );

  if (!three) {
    return (
      <div className="stage-wrap">
        <Scene>
          <Building rows={rows} billed={billed} beforeDue={beforeDue} selected={selected} onSelect={onSelect} animKey={animKey} hot={hot} vtId={vtId} />
        </Scene>
        {toggle}
      </div>
    );
  }
  return (
    <div className="stage-wrap tower-stage" title={undefined}>
      {loaded && (
        <TowerView windows={windows} animKey={animKey} hot={hot} selected={selected} calm={calm} api={api}
          onPick={onSelect} onHover={(id, x, y) => setTip(id ? { id, x, y } : null)} onFail={() => setAble(false)} />
      )}
      <span className="tower-sky">{PHASE_LABEL[phaseFor()]}</span>
      {toggle}
      <div className="tower-tools">
        <button className="btn btn-icon" aria-label="Turn left" onClick={() => api.current?.turn(-0.45)}><IconChevron dir="left" /></button>
        <button className="btn btn-icon" aria-label="Turn right" onClick={() => api.current?.turn(0.45)}><IconChevron /></button>
        <button className="btn btn-icon" aria-label="Zoom out" onClick={() => api.current?.zoom(1.25)}>−</button>
        <button className="btn btn-icon" aria-label="Zoom in" onClick={() => api.current?.zoom(0.8)}>+</button>
        <button className="btn btn-icon" aria-label="Whole building" onClick={() => { onClear(); api.current?.reset(); }}><IconBuilding /></button>
      </div>
      {hovered && tip && (
        <div className="tower-tip" style={{ left: tip.x, top: tip.y }} aria-hidden>
          <b>Floor {hovered.floor}, {hovered.unit}</b>
          <span>{hovered.vacant ? "Vacant" : hovered.tenant || "No name yet"}</span>
          {!hovered.vacant && <span>{describe(hovered)}</span>}
        </div>
      )}
      <div className="legend tower-legend" aria-hidden>
        <span className="l-paid"><i />Paid</span><span className="l-part"><i />Part-paid</span>
        {beforeDue ? <span className="l-due"><i />Not due yet</span> : <span className="l-owe"><i />Owing</span>}
        <span className="l-vac"><i />Vacant</span>
      </div>
      {/* The same windows as real buttons, for the keyboard and screen readers. */}
      <div className="tower-keys" role="group" aria-label="Units, floor 4 first">
        {[...rows].sort((a, b) => b.floor - a.floor).map((e) => {
          const id = unitId(e.floor, e.unit);
          return (
            <button key={id} type="button" className={focus === id ? "is-focus" : ""} aria-pressed={selected === id}
              onFocus={() => setFocus(id)} onBlur={() => setFocus(null)} onClick={() => onSelect(id)}>
              Floor {e.floor}, {e.unit}{e.tenant ? `, ${e.tenant}` : ""}: {describe(e)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
