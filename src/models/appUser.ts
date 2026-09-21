import type { AppLanguage } from "./language";

export type SubscriptionStatus = "active" | "trialing" | "past_due" | "canceled" | "none";
export type UserPlan = "free" | "premium";

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  createdAt?: number;
}

export interface UserPreferences {
  preferredLanguage?: AppLanguage;
  tools: string[];
  intolerances: string[];
  dietPresets: string[];
  cookingLevel: "nivel_cero" | "principiante" | "intermedio";
  weeklyBudgetEuros: number;
  studentMode: boolean;
  hasCompletedOnboarding?: boolean;
  appTutorialCompleted?: boolean;
  premiumTutorialCompleted?: boolean;
  functionalDiversity?: boolean;
  visualSupport?: "auto" | "pictograms" | "photos" | "text";
}

export const emptyPreferences = (): UserPreferences => ({
  preferredLanguage: "en",
  tools: [],
  intolerances: [],
  dietPresets: [],
  cookingLevel: "nivel_cero",
  weeklyBudgetEuros: 25,
  studentMode: true,
  functionalDiversity: false,
});

export function preferencesForCookingLevel(level: UserPreferences["cookingLevel"]): UserPreferences {
  const base = emptyPreferences();
  if (level === "intermedio") {
    return {
      ...base,
      cookingLevel: "intermedio",
      weeklyBudgetEuros: 45,
      studentMode: false,
    };
  }
  if (level === "principiante") {
    return {
      ...base,
      cookingLevel: "principiante",
      weeklyBudgetEuros: 35,
      studentMode: false,
    };
  }
  return base;
}

export interface UserProfile {
  id: string;
  email: string | null;
  displayName: string | null;
  plan: UserPlan;
  isCreator: boolean;
  subscriptionStatus: SubscriptionStatus;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  premiumExpiresAt: string | null;
  preferences: UserPreferences;
}

const hasNotExpired = (expiresAt: string | null | undefined) =>
  !expiresAt || new Date(expiresAt).getTime() > Date.now();

export const isPremium = (p: UserProfile | null | undefined) =>
  !!p
  && (
    p.isCreator
    || (
      p.plan === "premium"
      && (p.subscriptionStatus === "active" || p.subscriptionStatus === "trialing")
      && hasNotExpired(p.premiumExpiresAt)
    )
  );
