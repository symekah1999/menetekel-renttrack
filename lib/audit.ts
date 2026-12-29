import { MONTHS } from "./config";

export interface AuditRow {
  id: number; at: string; who_email: string | null; year: number | null; month: number | null;
  floor: number | null; unit: string | null; field: string; old: string | null; new: string | null;
}
const FIELD: Record<string, string> = {
  tenant: "tenant", phone: "phone number", rent: "rent", water: "water", paid: "typed amount paid", vacant: "vacancy", idNo: "ID number",
  email: "email", moveIn: "move-in date", deposit: "deposit", notes: "notes",
};
const show = (f: string, v: string | null) =>
  v === null || v === "" ? (["rent", "water", "paid", "deposit"].includes(f) ? "0" : "blank")
    : f === "vacant" ? (v === "true" ? "vacant" : "occupied") : /^\d+$/.test(v) && f !== "tenant" ? Number(v).toLocaleString() : v;

/** One plain sentence for a line of the history. */
export function describeChange(a: AuditRow): string {
  if (a.field === "opened") return `Opened ${MONTHS[a.month ?? 0]} ${a.year}`;
  if (a.field === "access") return `${a.new === "true" ? "Approved" : "Removed access for"} ${a.unit}`;
  if (a.field === "role") return `Changed ${a.unit} from ${a.old} to ${a.new}`;
  const where = `Floor ${a.floor}, ${a.unit}`;
  if (["phone", "idNo", "email", "notes"].includes(a.field)) return `${where}: ${FIELD[a.field]} changed`;
  return `${where}: ${FIELD[a.field] ?? a.field} from ${show(a.field, a.old)} to ${show(a.field, a.new)}`;
}

/**
 * Typing a name saves several times, so join a run of edits to the same thing
 * by the same person within ten minutes. Edits that end where they began drop out.
 * Expects newest first, and returns newest first.
 */
export function joinEdits(rows: AuditRow[]): AuditRow[] {
  const out: AuditRow[] = [];
  const open = new Map<string, AuditRow>();
  for (const a of rows) {
    const k = [a.who_email, a.year, a.month, a.floor, a.unit, a.field].join("|");
    const later = open.get(k);
    if (later && a.floor !== null && Date.parse(later.at) - Date.parse(a.at) < 10 * 60_000) { later.old = a.old; continue; }
    const c = { ...a };
    out.push(c); open.set(k, c);
  }
  const hidden = ["phone", "idNo", "email", "notes"];
  return out.filter((a) => a.floor === null || hidden.includes(a.field) || (a.old ?? "") !== (a.new ?? ""));
}
