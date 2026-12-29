import { FLOORS, unitsForFloor } from "./config";

/** The account number a tenant types on the Paybill, for example 2-3 for Floor 2, Unit 3. */
export const accountFor = (floor: number, unit: string) => `${floor}-${unit.replace(/\D/g, "")}`;

/** Understand it however it was typed: 2-3, 23, F2U3, f2 unit 3, "Floor 2 Unit 3". Null when unsure. */
export function parseAccount(raw: string): { floor: number; unit: string } | null {
  const s = raw.toUpperCase().replace(/FLOOR|FLR/g, "F").replace(/UNIT|ROOM|HOUSE|HSE|NO\.?/g, "U").replace(/[^A-Z0-9]/g, "");
  const m = s.match(/^F?(\d)U?(\d{1,2})$/);
  if (!m) return null;
  const floor = Number(m[1]);
  if (!FLOORS.includes(floor)) return null;
  const hit = unitsForFloor(floor).find((u) => u.label.replace(/\D/g, "") === m[2] || (m[2].length === 1 && u.label.replace(/^Unit /, "").split("+").includes(m[2])));
  return hit ? { floor, unit: hit.label } : null;
}
