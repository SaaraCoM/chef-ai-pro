import { beforeEach, describe, expect, it, vi } from "vitest";
import { profileService } from "./profileService";

const mocks = vi.hoisted(() => ({ read: vi.fn(), upsert: vi.fn(), getUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getUser: mocks.getUser },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }), upsert: mocks.upsert }),
} }));
const row = { id: "user-1", email: "cook@example.test", display_name: "Cook", plan: "free", is_creator: false,
  subscription_status: "none", stripe_customer_id: null, stripe_subscription_id: null,
  preferences: { functionalDiversity: true, visualSupport: "auto" } };

beforeEach(() => { vi.resetAllMocks(); });
describe("missing profile recovery", () => {
  it("keeps existing preferences and performs no write", async () => {
    mocks.read.mockResolvedValue({ data: row, error: null });
    expect((await profileService.getOrCreate(row.id)).preferences.functionalDiversity).toBe(true);
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.getUser).not.toHaveBeenCalled();
  });
  it("creates only the verified user's missing row, with no metadata privileges", async () => {
    mocks.read.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: row, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: row.id, email: row.email,
      user_metadata: { display_name: "Cook", preferences: row.preferences, plan: "premium", is_creator: true } } }, error: null });
    mocks.upsert.mockResolvedValue({ error: null });
    expect((await profileService.getOrCreate(row.id)).id).toBe(row.id);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ id: row.id, plan: "free", is_creator: false,
      subscription_status: "none", preferences: expect.objectContaining({ functionalDiversity: true }) }),
    { onConflict: "id", ignoreDuplicates: true });
  });
  it("never inserts for another user", async () => {
    mocks.read.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "other" } }, error: null });
    await expect(profileService.getOrCreate(row.id)).rejects.toThrow(/sesión/);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("does not replace profiles after read errors", async () => {
    mocks.read.mockResolvedValue({ data: null, error: new Error("offline") });
    await expect(profileService.getOrCreate(row.id)).rejects.toThrow("offline");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("reports an RLS rejection instead of fabricating a profile", async () => {
    mocks.read.mockResolvedValue({ data: null, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: row.id } }, error: null });
    mocks.upsert.mockResolvedValue({ error: new Error("RLS denied") });
    await expect(profileService.getOrCreate(row.id)).rejects.toThrow("RLS denied");
  });
});
