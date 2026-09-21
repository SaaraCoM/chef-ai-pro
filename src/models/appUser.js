

 
























export const emptyPreferences = () => ({
  preferredLanguage: "en",
  tools: [],
  intolerances: [],
  dietPresets: [],
  cookingLevel: "nivel_cero",
  weeklyBudgetEuros: 25,
  studentMode: true,
  functionalDiversity: false,
});

export function preferencesForCookingLevel(level) {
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














const hasNotExpired = (expiresAt) =>
  !expiresAt || new Date(expiresAt).getTime() > Date.now();

export const isPremium = (p) =>
  !!p
  && (
    p.isCreator
    || (
      p.plan === "premium"
      && (p.subscriptionStatus === "active" || p.subscriptionStatus === "trialing")
      && hasNotExpired(p.premiumExpiresAt)
    )
  );
