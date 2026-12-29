import { createHmac } from "crypto";
import type { PGlite } from "@electric-sql/pglite";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { adminOn, realDb } from "./pgClient";
import { accountFor, parseAccount } from "@/lib/account";
import { FLOORS, unitsForFloor } from "@/lib/config";
import { blankMonth } from "@/lib/store";
import { handleNotice, monthToSettle, parseNotice, recordPaybill } from "@/lib/server/paybill";
import { recordStkPayment } from "@/lib/server/recordPayment";
import { kindFor, smsText, REMINDERS_OFF } from "@/lib/reminderPlan";
import { runReminders } from "@/lib/server/reminders";
import { allow, hashToken, newToken, publicStay, readStay } from "@/lib/server/tenantView";
import { intentOf, parseInbound, replyTo, signedByMeta } from "@/lib/server/whatsapp";
import { knownPushHost } from "@/lib/server/push";

let db: PGlite, admin: SupabaseClient;
const NOW = new Date("2027-01-03T09:00:00Z");
const rows = async (q: string) => (await db.query<Record<string, unknown>>(q)).rows;
const bill = (o = {}) => parseNotice({ TransID: "TAB1234567", TransAmount: "4800.00", BillRefNumber: "2-3", TransTime: "20270103120000", FirstName: "JANE", ...o })!;

beforeAll(async () => { db = await realDb(); admin = adminOn(db); }, 60_000);
beforeEach(async () => {
  await db.exec("truncate payments, paybill, mpesa_requests, months, repairs, reminders, inbound, tenant_links, settings, audit");
  const month = (y: number, m: number, o: (r: { floor: number; unit: string }) => object) => db.query("insert into months (year, month, data) values ($1, $2, $3)", [y, m, JSON.stringify(blankMonth(m, y).map((r) => ({ ...r, tenant: `T${r.floor}${r.unit.replace(/\D/g, "")}`, ...o(r) })))]);
  const jane = (r: { floor: number; unit: string }) => (r.floor === 2 && r.unit === "Unit 3" ? { tenant: "Jane Wanjiru", phone: "0712 345 678", idNo: "9988" } : {});
  await month(2026, 11, (r) => ({ ...jane(r), paid: r.floor === 2 && r.unit === "Unit 3" ? 4000 : 9999 }));
  await month(2027, 0, jane);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("account numbers", () => {
  it("round-trips every unit, however it is typed", () => {
    for (const f of FLOORS) for (const u of unitsForFloor(f)) expect(parseAccount(accountFor(f, u.label))).toEqual({ floor: f, unit: u.label });
    for (const s of ["2-3", "23", "F2U3", "f2 unit 3", "Floor 2, Unit 3", "2 / 3", "F2-Unit3"]) expect(parseAccount(s), s).toEqual({ floor: 2, unit: "Unit 3" });
    for (const s of ["0-6", "0-7", "0-67", "F0-Unit67"]) expect(parseAccount(s), s).toEqual({ floor: 0, unit: "Unit 6+7" });
  });
  it("won't guess", () => { for (const s of ["", "Jane", "5-1", "2-8", "0712345678", "2", "1234", "rent"]) expect(parseAccount(s), s).toBeNull(); });
});

describe("Paybill payments", () => {
  it("records one on the right unit and month, once, however often it is reported", async () => {
    expect(await handleNotice(admin, bill(), NOW)).toBe("recorded");
    expect(await handleNotice(admin, bill(), NOW)).toBe("seen");
    const p = await rows("select * from payments");
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ year: 2027, month: 0, floor: 2, unit: "Unit 3", amount: 4800, receipt: "TAB1234567", source: "c2b", paid_on: "03/01/2027" });
  });
  it("goes to this month first, then the oldest debt", async () => {
    await handleNotice(admin, bill(), NOW);
    await handleNotice(admin, bill({ TransID: "TAB1234568", TransAmount: 800 }), NOW);
    expect((await rows("select year, month from payments order by created_at, amount desc")).map((x) => `${x.year}-${x.month}`)).toEqual(["2027-0", "2026-11"]);
    expect(monthToSettle([{ year: 2026, month: 11, balance: 0 }, { year: 2027, month: 0, balance: 0 }], { year: 2027, month: 1 })).toEqual({ year: 2027, month: 0 });
    expect(monthToSettle([], { year: 2027, month: 0 })).toBeNull();
  });
  it("keeps an unknown account for a person, then records it once when they choose", async () => {
    const n = bill({ BillRefNumber: "rent jane" });
    expect(await handleNotice(admin, n, NOW)).toBe("waiting");
    expect(await rows("select * from payments")).toHaveLength(0);
    expect(await recordPaybill(admin, n, 2, "Unit 3", { year: 2027, month: 0 }, null)).toBe("recorded");
    expect(await recordPaybill(admin, n, 2, "Unit 4", { year: 2027, month: 0 }, null)).toBe("already");
    expect(await rows("select unit from payments")).toEqual([{ unit: "Unit 3" }]);
  });
  it("picks up where it left off if an earlier try stopped half way", async () => {
    await db.query("insert into paybill (trans_id, amount, account, paid_on) values ('TAB1234567', 4800, '2-3', '03/01/2027')");
    expect(await handleNotice(admin, bill(), NOW)).toBe("recorded");
  });
  it("does not count a prompted payment twice, whichever message comes first", async () => {
    const ask = (id: string) => db.query("insert into mpesa_requests (checkout_id, year, month, floor, unit, amount, created_at) values ($1, 2027, 0, 2, 'Unit 3', 4800, $2)", [id, new Date(NOW.getTime() - 60_000).toISOString()]);
    const req = { checkout_id: "ws1", year: 2027, month: 0, floor: 2, unit: "Unit 3", amount: 4800, requested_by: null };
    await ask("ws1");
    expect(await handleNotice(admin, bill({ BillRefNumber: "F2-Unit3" }), NOW)).toBe("prompt");
    expect((await recordStkPayment(admin, req, { amount: 4800, receipt: "TAB1234567" })).ok).toBe(true);
    expect(await rows("select source, receipt from payments")).toEqual([{ source: "stk", receipt: "TAB1234567" }]);
    // the other way round, first recorded without a receipt by the status check
    await db.exec("truncate payments, paybill, mpesa_requests"); await ask("ws1");
    await recordStkPayment(admin, req, {});
    await db.exec("update mpesa_requests set status = 'success'");
    expect(await handleNotice(admin, bill({ BillRefNumber: "F2-Unit3" }), NOW)).toBe("prompt");
    expect(await rows("select receipt from payments")).toEqual([{ receipt: "TAB1234567" }]);
    // a second, separate payment of the same amount still counts
    expect(await handleNotice(admin, bill({ TransID: "TAB7777777" }), NOW)).toBe("recorded");
    expect(await rows("select * from payments")).toHaveLength(2);
  });
  it("treats a receipt already in the ledger as recorded", async () => {
    await handleNotice(admin, bill(), NOW);
    await db.query("insert into mpesa_requests (checkout_id, year, month, floor, unit, amount) values ('ws9', 2027, 0, 2, 'Unit 3', 4800)");
    expect((await recordStkPayment(admin, { checkout_id: "ws9", year: 2027, month: 0, floor: 2, unit: "Unit 3", amount: 4800, requested_by: null }, { receipt: "TAB1234567" })).ok).toBe(true);
    expect(await rows("select * from payments")).toHaveLength(1);
  });
  it("ignores nonsense", () => { for (const b of [null, {}, { TransID: "x", TransAmount: 5 }, { TransID: "TAB1234567", TransAmount: "-5" }, { TransID: "TAB1234567", TransAmount: "abc" }]) expect(parseNotice(b)).toBeNull(); });
  it("can only be written by the server", async () => {
    const id = "00000000-0000-0000-0000-000000000001";
    await db.query("insert into auth.users values ($1, 'o@x') on conflict do nothing", [id]);
    await expect(db.transaction(async (t) => { await t.query("select set_config('test.uid', $1, true)", [id]); await t.exec("set local role authenticated"); await t.query("insert into payments (id, year, month, floor, unit, amount, source, created_by) values (gen_random_uuid(), 2027, 0, 1, 'Unit 1', 1, 'c2b', $1)", [id]); })).rejects.toThrow(/row-level/);
  });
});

describe("SMS reminders", () => {
  const S = { ...REMINDERS_OFF, on: true, paybill: "123456" };
  it("knows which day is which", () => {
    expect([1, 3, 5, 7, 14, 20].map((d) => kindFor(d, 5, { ...S, onDay: true }))).toEqual([null, "before", "day", "after2", "after9", null]);
    expect(kindFor(5, 5, { ...S, before: 0 })).toBeNull();
  });
  it("is short, plain and gives the account number", () => {
    const t = smsText("before", { tenant: "Wanjirũ K", floor: 2, unit: "Unit 3", balance: 4800, month: 0, paybill: "123456" });
    expect(t).toBe("Hello Wanjiru, January rent for Floor 2 Unit 3 is KSh 4,800, due by the 5th. Paybill 123456, account 2-3. If you have paid, please ignore this. Menetekel Apartments");
    expect(t.length).toBeLessThanOrEqual(160 * 2);
  });
  it("sends each one once, only to people who owe and can be reached", async () => {
    vi.stubEnv("AT_USERNAME", "x"); vi.stubEnv("AT_API_KEY", "k");
    const sent: string[] = [];
    vi.stubGlobal("fetch", async (_: string, o: { body: URLSearchParams }) => { sent.push(o.body.get("to")!); return new Response(JSON.stringify({ SMSMessageData: { Recipients: [{ statusCode: 101 }] } })); });
    expect((await runReminders(admin, NOW)).why).toMatch(/switched off/);
    await db.query("insert into settings (id, value) values ('reminders', $1)", [JSON.stringify(S)]);
    expect(await runReminders(admin, NOW)).toEqual({ kind: "before", sent: 1, failed: 0 });
    expect(await runReminders(admin, NOW)).toEqual({ kind: "before", sent: 0, failed: 0 });
    expect(sent).toEqual(["+254712345678"]);
    await handleNotice(admin, bill(), NOW);
    expect(await runReminders(admin, new Date("2027-01-07T05:00:00Z"))).toMatchObject({ kind: "after2", sent: 0 }); // paid
    expect((await runReminders(admin, new Date("2027-01-09T05:00:00Z"))).kind).toBeNull();
  });
  it("respects the never-write list and notes failures", async () => {
    vi.stubEnv("AT_USERNAME", "x"); vi.stubEnv("AT_API_KEY", "k");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ SMSMessageData: { Recipients: [{ statusCode: 405, status: "InsufficientBalance" }] } })));
    await db.query("insert into settings (id, value) values ('reminders', $1)", [JSON.stringify({ ...S, skip: ["2|Unit 3"] })]);
    expect(await runReminders(admin, NOW)).toMatchObject({ sent: 0, failed: 0 });
    await db.query("update settings set value = $1", [JSON.stringify(S)]);
    expect(await runReminders(admin, NOW)).toMatchObject({ sent: 0, failed: 1 });
    expect((await rows("select status, note from reminders"))[0]).toEqual({ status: "failed", note: "InsufficientBalance" });
  });
});

describe("a tenant's own page", () => {
  const today = { year: 2027, month: 0 };
  it("shows their own figures and nothing private", async () => {
    const s = (await readStay(admin, 2, "Unit 3", "jane wanjiru ", today))!;
    const v = publicStay(s);
    expect(v).toMatchObject({ name: "Jane", account: "2-3", owed: 5600 });
    expect(v.months.map((m) => m.balance)).toEqual([4800, 800]);
    expect(JSON.stringify(v)).not.toMatch(/712|9988|T2|idNo|phone|deposit|notes/);
  });
  it("closes when someone else lives there, and never shows the last tenant's months", async () => {
    await db.query("update months set data = (select jsonb_agg(case when x->>'floor' = '2' and x->>'unit' = 'Unit 3' then x || '{\"tenant\":\"New Person\"}' else x end) from jsonb_array_elements(data) x) where year = 2027");
    expect(await readStay(admin, 2, "Unit 3", "Jane Wanjiru", today)).toBeNull();
    expect((await readStay(admin, 2, "Unit 3", "New Person", today))!.months).toHaveLength(1);
  });
  it("uses links that can't be guessed or read back", () => {
    const t = newToken();
    expect(t).toMatch(/^[\w-]{43}$/); expect(newToken()).not.toBe(t);
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/); expect(hashToken(t)).not.toContain(t);
  });
  it("limits how often things can be done", async () => {
    const r = []; for (let i = 0; i < 4; i++) r.push(await allow(admin, "a", "pay", 3, 60));
    expect(r).toEqual([true, true, true, false]);
    expect(await allow(admin, "b", "pay", 3, 60)).toBe(true);
  });
});

describe("WhatsApp assistant", () => {
  const from = (text: string, who = "254712345678") => replyTo(admin, { id: "1", from: who, text }, NOW);
  it("gives a tenant their own balance and receipts", async () => {
    expect(await from("1")).toContain("You owe KSh 5,600, earlier months included.");
    expect(await from("salio langu?")).toContain("account number is 2-3");
    await handleNotice(admin, bill(), NOW);
    expect(await from("receipts")).toContain("03/01/2027: KSh 4,800 for January (TAB1234567)");
  });
  it("tells a stranger nothing", async () => {
    const t = await from("1", "254799999999");
    expect(t).toMatch(/not on our records/); expect(t).not.toMatch(/KSh|Floor|Jane/);
  });
  it("logs a repair and spots an urgent one", async () => {
    expect(await from("3")).toMatch(/Write 3 followed by/);
    expect(await from("3 Burst pipe in the kitchen")).toMatch(/reported/);
    expect((await rows("select floor, unit, title, urgent, source from repairs"))[0]).toEqual({ floor: 2, unit: "Unit 3", title: "Burst pipe in the kitchen", urgent: true, source: "whatsapp" });
  });
  it("understands words and numbers, and offers the menu otherwise", async () => {
    expect(["1", "2", "3 tap", "4", "5", "hello", "lipa", "deni"].map((x) => intentOf(x).kind)).toEqual(["balance", "receipts", "repair", "pay", "person", "menu", "pay", "balance"]);
    expect(await from("hi")).toContain("automatic service");
    expect(await from("4")).toContain("not available"); // M-Pesa isn't set up in this test
  });
  it("only believes messages signed by WhatsApp, for this number", () => {
    const raw = '{"a":1}', sig = `sha256=${createHmac("sha256", "s").update(raw).digest("hex")}`;
    expect(signedByMeta(raw, sig, "s")).toBe(true); expect(signedByMeta(raw + " ", sig, "s")).toBe(false); expect(signedByMeta(raw, null, "s")).toBe(false);
    const body = (id: string) => ({ entry: [{ changes: [{ value: { metadata: { phone_number_id: id }, messages: [{ id: "m", from: "254", type: "text", text: { body: "1" } }] } }] }] });
    expect(parseInbound(body("me"), "me")).toHaveLength(1); expect(parseInbound(body("other"), "me")).toHaveLength(0); expect(parseInbound(null, "me")).toEqual([]);
  });
});

describe("alerts", () => {
  it("only ever calls the browsers' own push services", () => {
    for (const ok of ["https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/x", "https://web.push.apple.com/x"]) expect(knownPushHost(ok)).toBe(true);
    for (const no of ["http://fcm.googleapis.com/x", "https://169.254.169.254/", "https://fcm.googleapis.com.evil.com/", "https://localhost/", "https://fcm.googleapis.com:8080/x", "x"]) expect(knownPushHost(no)).toBe(false);
  });
});
