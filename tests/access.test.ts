import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "fs";
import { beforeAll, describe, expect, it } from "vitest";

/** The real SQL files, run on a real Postgres, tried as each kind of person. */
const OWNER = "00000000-0000-0000-0000-000000000001", CARE = "00000000-0000-0000-0000-000000000002", NEW = "00000000-0000-0000-0000-000000000003", MEMBER = "00000000-0000-0000-0000-000000000004";
let db: PGlite;

async function as<T = Record<string, unknown>>(uid: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid', $1, true)", [uid ?? ""]);
    if (uid) await tx.exec("set local role authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}
const row = (o = {}) => ({ floor: 1, unit: "Unit 1", rent: 6500, merged: false, tenant: "Jane", phone: "0712345678", water: 0, paid: 0, date: "", receipt: "", vacant: false, ...o });
const setMonth = (uid: string, rows: unknown[]) => as(uid, "update months set data = $1::jsonb where year = 2027 and month = 0 returning year", [JSON.stringify(rows)]);
const pay = (uid: string, o: Record<string, unknown> = {}) => {
  const p = { source: "manual", amount: 100, by: uid, receipt: "", ...o };
  return as(uid, "insert into payments (id, year, month, floor, unit, amount, source, created_by, receipt) values (gen_random_uuid(), 2027, 0, 1, 'Unit 1', $1, $2, $3, $4) returning id", [p.amount, p.source, p.by, p.receipt]);
};

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role authenticated; create role anon;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated;
    alter default privileges in schema public grant all on tables to authenticated;
  `);
  const files = ["supabase-setup.sql", "supabase-mpesa.sql", "supabase-payments.sql", "supabase-expenses.sql", "supabase-release-2.sql"];
  for (const f of files) await db.exec(readFileSync(f, "utf8"));
  await db.exec(readFileSync("supabase-release-2.sql", "utf8")); // must be safe to run twice
  for (const [id, mail] of [[OWNER, "owner@x"], [CARE, "care@x"], [NEW, "new@x"], [MEMBER, "member@x"]]) await db.query("insert into auth.users values ($1, $2)", [id, mail]);
  await as(OWNER, "update profiles set approved = true, role = 'caretaker' where id = $1", [CARE]);
  await as(OWNER, "update profiles set approved = true where id = $1", [MEMBER]);
  await as(OWNER, "insert into months (year, month, data) values (2027, 0, $1::jsonb)", [JSON.stringify([row(), row({ unit: "Unit 2", tenant: "Ali" })])]);
}, 60_000);

describe("caretaker access", () => {
  it("can set water", async () => {
    expect(await setMonth(CARE, [row({ water: 450, ts: 5 }), row({ unit: "Unit 2", tenant: "Ali" })])).toHaveLength(1);
  });
  it("cannot change rent, tenants, paid amounts or vacancy, or drop a unit", async () => {
    const two = row({ unit: "Unit 2", tenant: "Ali" });
    for (const bad of [{ rent: 1 }, { tenant: "X" }, { paid: 6500 }, { vacant: true }, { phone: "1" }, { deposit: 5 }, { water: -5 }, { water: "abc" }]) {
      await expect(setMonth(CARE, [row(bad), two]), JSON.stringify(bad)).rejects.toThrow(/caretaker/i);
    }
    await expect(setMonth(CARE, [row()])).rejects.toThrow(/caretaker/i);
  });
  it("cannot replace one unit with a copy of another", async () => {
    await setMonth(OWNER, [row(), row({ unit: "Unit 2", tenant: "Ali" })]);
    await expect(setMonth(CARE, [row(), row()])).rejects.toThrow(/caretaker/i);
  });
  it("cannot open a month, see expenses, change settings or read the history", async () => {
    await expect(as(CARE, "insert into months (year, month, data) values (2027, 1, '[]')")).rejects.toThrow(/row-level/);
    await as(OWNER, "insert into expenses (id, year, month, category, amount, created_by) values (gen_random_uuid(), 2027, 0, 'repairs', 5, $1)", [OWNER]);
    expect(await as(CARE, "select * from expenses")).toHaveLength(0);
    expect(await as(OWNER, "select * from expenses")).toHaveLength(1);
    expect(await as(CARE, "select * from audit")).toHaveLength(0);
    await expect(as(CARE, "insert into settings (id, value) values ('water', '{}')")).rejects.toThrow(/row-level/);
    await expect(as(CARE, "insert into moveouts (id, floor, unit, tenant, data, created_by) values (gen_random_uuid(), 1, 'Unit 1', 'x', '{}', $1)", [CARE])).rejects.toThrow(/row-level/);
  });
  it("can add a payment as itself, but not reverse, import, or pose as someone else", async () => {
    expect(await pay(CARE)).toHaveLength(1);
    await expect(pay(CARE, { source: "reversal", amount: -100 })).rejects.toThrow(/row-level/);
    await expect(pay(CARE, { source: "csv" })).rejects.toThrow(/row-level/);
    await expect(pay(CARE, { amount: -5 })).rejects.toThrow(/row-level/);
    await expect(pay(CARE, { source: "stk" })).rejects.toThrow(/row-level/);
    await expect(pay(CARE, { by: OWNER })).rejects.toThrow(/row-level/);
    expect(await pay(OWNER, { source: "reversal", amount: -100 })).toHaveLength(1);
    expect(await pay(MEMBER, { source: "csv" })).toHaveLength(1);
  });
  it("cannot promote itself or approve others", async () => {
    await as(CARE, "update profiles set role = 'owner' where id = $1", [CARE]);
    await as(CARE, "update profiles set approved = true where id = $1", [NEW]);
    const p = await as<{ id: string; role: string; approved: boolean }>(OWNER, "select id, role, approved from profiles");
    expect(p.find((x) => x.id === CARE)!.role).toBe("caretaker");
    expect(p.find((x) => x.id === NEW)!.approved).toBe(false);
  });
  it("can report and finish repairs and read meters", async () => {
    expect(await as(CARE, "insert into repairs (id, floor, unit, title, created_by) values (gen_random_uuid(), 1, 'Unit 1', 'Tap', $1) returning id", [CARE])).toHaveLength(1);
    expect(await as(CARE, "update repairs set status = 'done' returning id")).toHaveLength(1);
    expect(await as(CARE, "insert into meter_readings (id, year, month, floor, unit, prev, now, charge, created_by) values (gen_random_uuid(), 2027, 0, 1, 'Unit 1', 10, 15, 500, $1) returning id", [CARE])).toHaveLength(1);
    expect(await as(CARE, "update meter_readings set charge = 0 returning id")).toHaveLength(0);
    expect(await as(OWNER, "delete from repairs returning id")).toHaveLength(0);
  });
});

describe("an account nobody approved", () => {
  it("sees nothing and writes nothing", async () => {
    for (const t of ["months", "payments", "expenses", "repairs", "meter_readings", "moveouts", "settings", "audit", "ai_usage"]) expect(await as(NEW, `select * from ${t}`), t).toHaveLength(0);
    await expect(pay(NEW)).rejects.toThrow(/row-level/);
    expect(await setMonth(NEW, [])).toHaveLength(0);
  });
});

describe("change history", () => {
  it("records who changed what, hides private values, and cannot be altered", async () => {
    await db.exec("truncate audit");
    await setMonth(OWNER, [row({ rent: 7000, phone: "0799999999", idNo: "123" }), row({ unit: "Unit 2", tenant: "Ali", water: 0 })]);
    const a = await as<{ field: string; old: string | null; new: string | null; who_email: string; unit: string }>(OWNER, "select * from audit order by id");
    expect(a.map((x) => [x.field, x.old, x.new])).toEqual([["phone", null, null], ["rent", "6500", "7000"], ["idNo", null, null]]);
    expect(a[0]).toMatchObject({ who_email: "owner@x", unit: "Unit 1" });
    await expect(as(OWNER, "insert into audit (field) values ('x')")).rejects.toThrow();
    expect(await as(OWNER, "delete from audit returning id")).toHaveLength(0);
    expect(await as(OWNER, "update audit set new = '1' returning id")).toHaveLength(0);
  });
  it("ignores a save that changes nothing real", async () => {
    await db.exec("truncate audit");
    await setMonth(OWNER, [row({ rent: 7000, phone: "0799999999", idNo: "123", ts: 9, water: undefined }), row({ unit: "Unit 2", tenant: "Ali" })]);
    expect(await as(OWNER, "select * from audit")).toHaveLength(0);
  });
  it("still lets the server write without a signed-in person", async () => {
    await db.query("update months set data = $1::jsonb where year = 2027 and month = 0", [JSON.stringify([row({ water: 1, rent: 1 }), row({ unit: "Unit 2" })])]);
  });
});
