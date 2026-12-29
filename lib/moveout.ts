"use client";

import { CloudRow, cloudTable } from "./cloudTable";

export interface Deduction { what: string; amount: number }
export interface MoveOut extends CloudRow {
  floor: number; unit: string; tenant: string; createdAt: string;
  data: { leftOn: string; deposit: number; owed: number; deductions: Deduction[]; toTenant: number; toLandlord: number; note: string };
}
export const moveoutsTable = cloudTable<MoveOut>("moveouts", {
  columns: "id, floor, unit, tenant, data, created_at", order: "created_at", addOnly: true, signed: true,
  toRow: (x) => ({ id: x.id, floor: x.floor, unit: x.unit, tenant: x.tenant, data: x.data, created_at: x.createdAt }),
  fromRow: (r) => ({ id: String(r.id), floor: Number(r.floor), unit: String(r.unit), tenant: String(r.tenant), data: r.data as MoveOut["data"], createdAt: String(r.created_at) }),
});

/** The final account: deposit, less rent owed and repairs. A negative `owed` means the tenant had paid ahead. */
export function settle(deposit: number, owed: number, deductions: Deduction[]): { taken: number; toTenant: number; toLandlord: number } {
  const taken = deductions.reduce((s, d) => s + Math.max(0, Math.round(d.amount || 0)), 0);
  const left = Math.round(deposit) - Math.round(owed) - taken;
  return { taken, toTenant: Math.max(0, left), toLandlord: Math.max(0, -left) };
}
