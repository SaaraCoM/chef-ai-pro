// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { recipeQuota } from "../supabase/functions/_shared/recipeQuota";

const uid = "00000000-0000-4000-8000-000000000001";
let db: PGlite;
beforeAll(async () => {
  db = await PGlite.create();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table usage_limits (
      user_id uuid not null, date date not null, recipes_generated_today integer not null default 0,
      fridge_feature_used boolean not null default false, unique(user_id, date)
    );
    grant select, insert, update, delete on usage_limits to authenticated;
  `);
  await db.exec(readFileSync("supabase/migrations/20260921200000_universal_recipe_quota.sql", "utf8"));
}, 30_000);
beforeEach(async () => { await db.exec("reset role; truncate usage_limits"); });
afterAll(async () => { await db?.close(); });

async function quota(consume = true, amount = 1, user = uid) {
  const result = await db.query<{ result: { allowed: boolean; used: number; limit: number; date: string } }>(
    "select apply_recipe_daily_quota($1, $2, $3, false) as result", [user, consume, amount]);
  return result.rows[0].result;
}

describe("daily recipe quota migration", () => {
  it("allows the tenth delivery and rejects the eleventh without incrementing", async () => {
    expect(await quota(true, 9)).toMatchObject({ allowed: true, used: 9 });
    expect(await quota()).toMatchObject({ allowed: true, used: 10 });
    expect(await quota()).toMatchObject({ allowed: false, used: 10 });
  });
  it("checks without charging before a provider failure", async () => {
    await quota(false); await quota(false);
    expect(await quota()).toMatchObject({ allowed: true, used: 1 });
  });
  it("does not share usage between users or with yesterday", async () => {
    await db.query("insert into usage_limits values ($1, (now() at time zone 'UTC')::date - 1, 10, false)", [uid]);
    expect(await quota()).toMatchObject({ allowed: true, used: 1 });
    expect(await quota(true, 10, "00000000-0000-4000-8000-000000000002")).toMatchObject({ allowed: true, used: 10 });
    expect(await quota()).toMatchObject({ allowed: true, used: 2 });
  });
  it("rejects a whole batch if there is insufficient remaining quota", async () => {
    await quota(true, 8);
    expect(await quota(true, 3)).toMatchObject({ allowed: false, used: 8 });
    expect(await quota(true, 2)).toMatchObject({ allowed: true, used: 10 });
  });
  it("caps a burst of queued calls at ten (PGlite uses one connection)", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => quota()));
    expect(results.filter((result) => result.allowed)).toHaveLength(10);
    expect(await quota(false)).toMatchObject({ allowed: false, used: 10 });
  });
  it("denies quota writes and RPC execution to authenticated clients", async () => {
    await quota();
    await db.exec("set role authenticated");
    await expect(quota()).rejects.toThrow(/permission denied/i);
    await expect(db.exec("update usage_limits set recipes_generated_today = 0")).rejects.toThrow(/permission denied/i);
    await db.exec("reset role; set role service_role");
    expect(await quota()).toMatchObject({ allowed: true, used: 2 });
  });
  it.each([0, -1, 11, null])("rejects invalid batch size %s", async (amount) => {
    await expect(quota(true, amount)).rejects.toThrow("Invalid quota request");
  });
});

describe("quota RPC contract", () => {
  it("fails closed on missing RPC or invalid payload", async () => {
    for (const response of [{ data: null, error: { code: "PGRST202" } }, { data: {}, error: null }, { data: { allowed: "true" }, error: null }]) {
      await expect(recipeQuota({ rpc: vi.fn().mockResolvedValue(response) }, uid)).rejects.toMatchObject({ code: "QUOTA_UNAVAILABLE", status: 503 });
    }
  });
  it("returns a Spanish daily error, with no plan override", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { allowed: false }, error: null });
    await expect(recipeQuota({ rpc }, uid)).rejects.toMatchObject({ code: "DAILY_QUOTA_EXCEEDED", status: 429, message: expect.stringContaining("Vuelve mañana") });
    expect(rpc).toHaveBeenCalledWith("apply_recipe_daily_quota", { _user_id: uid, _consume: false, _amount: 1, _fridge: false });
  });
});
