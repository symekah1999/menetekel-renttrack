import type { EffEntry } from "./store";
import { compact, shortUnit, unitState } from "./status";
import type { WindowView } from "./tower";

export function towerWindows(rows: EffEntry[], billed: boolean, beforeDue = false): WindowView[] {
  return rows.map((e) => {
    const s = unitState(e, billed, beforeDue);
    const note = s.status === "paid" ? "Paid" : s.status === "part" ? `${compact(s.balance)} left` : s.status === "owe" || s.status === "due" ? compact(s.balance) : s.status === "vacant" ? "Vacant" : "";
    return { id: `${e.floor}|${e.unit}`, no: shortUnit(e.unit), status: s.status, fill: s.fill, note };
  });
}

/** Can this device draw 3D at all? */
export function canDraw3d(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch { return false; }
}
