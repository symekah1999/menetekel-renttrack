"use client";

import { CloudRow, cloudTable } from "./cloudTable";

export type RepairStatus = "open" | "doing" | "done";
export const REPAIR_LABEL: Record<RepairStatus, string> = { open: "Reported", doing: "Being fixed", done: "Fixed" };
export const SHARED = "Shared areas";

export interface Repair extends CloudRow {
  floor: number; unit: string; title: string; detail: string; urgent: boolean; status: RepairStatus;
  cost: number | null; expenseId: string | null; source: "app" | "whatsapp" | "tenant";
  reportedAt: string; doneAt: string | null; updatedAt: string;
}
export const repairsTable = cloudTable<Repair>("repairs", {
  columns: "id, floor, unit, title, detail, urgent, status, cost, expense_id, source, reported_at, done_at, updated_at", order: "reported_at", signed: true,
  toRow: (x) => ({
    id: x.id, floor: x.floor, unit: x.unit, title: x.title, detail: x.detail || null, urgent: x.urgent, status: x.status, cost: x.cost,
    expense_id: x.expenseId, source: x.source, reported_at: x.reportedAt, done_at: x.doneAt, updated_at: x.updatedAt,
  }),
  fromRow: (r) => ({
    id: String(r.id), floor: Number(r.floor), unit: String(r.unit), title: String(r.title), detail: String(r.detail ?? ""), urgent: !!r.urgent,
    status: (["open", "doing", "done"].includes(String(r.status)) ? r.status : "open") as RepairStatus,
    cost: r.cost === null || r.cost === undefined ? null : Number(r.cost), expenseId: r.expense_id ? String(r.expense_id) : null,
    source: (["whatsapp", "tenant"].includes(String(r.source)) ? r.source : "app") as Repair["source"],
    reportedAt: String(r.reported_at), doneAt: r.done_at ? String(r.done_at) : null, updatedAt: String(r.updated_at ?? r.reported_at),
  }),
});

const RANK: Record<RepairStatus, number> = { open: 0, doing: 1, done: 2 };
/** Unfinished first, urgent before the rest, then the longest waiting. Finished ones newest first. */
export function sortRepairs(list: Repair[]): Repair[] {
  return [...list].sort((a, b) =>
    (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0)
    || (a.status === "done" ? (b.doneAt ?? "").localeCompare(a.doneAt ?? "") : Number(b.urgent) - Number(a.urgent) || a.reportedAt.localeCompare(b.reportedAt) || RANK[a.status] - RANK[b.status]));
}
export const daysOpen = (r: Repair, now = Date.now()) => Math.max(0, Math.floor(((r.doneAt ? Date.parse(r.doneAt) : now) - Date.parse(r.reportedAt)) / 86_400_000));
