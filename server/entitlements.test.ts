import { describe, expect, it } from "vitest";
import { hasPremiumEntitlement } from "./entitlements";

describe("hasPremiumEntitlement", () => {
  it("allows creators and active non-expired Premium subscriptions", () => {
    expect(hasPremiumEntitlement({ is_creator: true, plan: "free" })).toBe(true);
    expect(hasPremiumEntitlement({ plan: "premium", subscription_status: "active", premium_expires_at: new Date(Date.now() + 60_000).toISOString() })).toBe(true);
  });

  it("blocks free, cancelled and expired profiles", () => {
    expect(hasPremiumEntitlement({ plan: "free", subscription_status: "none" })).toBe(false);
    expect(hasPremiumEntitlement({ plan: "premium", subscription_status: "canceled" })).toBe(false);
    expect(hasPremiumEntitlement({ plan: "premium", subscription_status: "active", premium_expires_at: new Date(Date.now() - 60_000).toISOString() })).toBe(false);
  });
});

