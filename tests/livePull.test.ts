import { beforeEach, describe, expect, it, vi } from "vitest";
import { installBrowserStub } from "./helpers";

const asked: { since?: string } = {};
let table: Record<string, unknown>[] = [];
vi.mock("@/lib/supabase", () => ({
  cloudConfigured: () => true,
  getSupabase: () => ({
    from: () => {
      const q = {
        select: () => q, order: () => q, eq: () => q,
        gt: (_: string, v: string) => { asked.since = v; return q; },
        limit: () => Promise.resolve({ data: table.filter((r) => String(r.created_at) > asked.since!), error: null }),
      };
      return q;
    },
  }),
}));

const ls = installBrowserStub();
beforeEach(() => { ls.clear(); table = []; });
const { pullNewPayments } = await import("@/lib/cloud");
const { loadPayments, savePayments } = await import("@/lib/store");
const { toRow } = await import("@/lib/ledger");

const pay = (id: string, at: string, over = {}) => ({ id, year: 2027, month: 0, floor: 1, unit: "Unit 2", amount: 4800, receipt: id, source: "stk" as const, paidOn: "03/01/2027", createdAt: at, synced: true, ...over });
const row = (p: ReturnType<typeof pay>) => ({ ...toRow(p), created_at: p.createdAt });

describe("pullNewPayments", () => {
  it("adds what is new, keeps what is here, and never doubles a payment", async () => {
    const a = pay("a", "2027-01-03T08:00:00.000Z"), waiting = pay("w", "2027-01-03T08:20:00.000Z", { synced: false, source: "manual" });
    savePayments(2027, [a, waiting]);
    table = [row(a), row(pay("b", "2027-01-03T08:30:00.000Z"))];
    await pullNewPayments(2027);
    await pullNewPayments(2027);
    expect(loadPayments(2027).map((p) => [p.id, p.synced])).toEqual([["a", true], ["w", false], ["b", true]]);
  });
  it("marks a waiting payment as saved once it comes back from the cloud", async () => {
    const w = pay("w", "2027-01-03T08:20:00.000Z", { synced: false });
    savePayments(2027, [w]);
    table = [row(w)];
    await pullNewPayments(2027);
    expect(loadPayments(2027)).toHaveLength(1);
    expect(loadPayments(2027)[0].synced).toBe(true);
  });
});
