import { describe, expect, it } from "vitest";
import { isPremium, type UserProfile } from "./appUser";

function profile(overrides: Partial<UserProfile>): UserProfile {
  return {
    id: "u1",
    email: "user@example.com",
    displayName: null,
    plan: "free",
    isCreator: false,
    subscriptionStatus: "none",
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    premiumExpiresAt: null,
    preferences: {
      tools: [],
      intolerances: [],
      dietPresets: [],
      cookingLevel: "nivel_cero",
      weeklyBudgetEuros: 25,
      studentMode: true,
    },
    ...overrides,
  };
}

describe("isPremium", () => {
  it("requires premium plan and active status", () => {
    expect(isPremium(profile({ subscriptionStatus: "active" }))).toBe(false);
    expect(isPremium(profile({ plan: "premium", subscriptionStatus: "none" }))).toBe(false);
    expect(isPremium(profile({ plan: "premium", subscriptionStatus: "active" }))).toBe(true);
  });

  it("rejects expired premium unless user is creator", () => {
    expect(isPremium(profile({
      plan: "premium",
      subscriptionStatus: "active",
      premiumExpiresAt: "2000-01-01T00:00:00.000Z",
    }))).toBe(false);
    expect(isPremium(profile({ isCreator: true }))).toBe(true);
  });
});
