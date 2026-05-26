export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled" | "none";
export type UserPlan = "free" | "premium";

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  createdAt?: number;
}

export interface UserPreferences {
  tools: string[];
  intolerances: string[];
  dietPresets: string[];
}

export const emptyPreferences = (): UserPreferences => ({
  tools: [],
  intolerances: [],
  dietPresets: [],
});

export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string | null;
  plan: UserPlan;
  isCreator: boolean;
  subscriptionStatus: SubscriptionStatus;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  preferences: UserPreferences;
}

export const isPremium = (p: UserProfile | null | undefined) =>
  !!p && (p.isCreator || p.plan === "premium" || p.subscriptionStatus === "active" || p.subscriptionStatus === "trialing");