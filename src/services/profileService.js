 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } }
import { supabase } from "@/integrations/supabase/client";

import { emptyPreferences } from "@/models/appUser";
import { normalizeAppLanguage } from "@/models/language";














export function normalizePreferences(raw) {
  const base = emptyPreferences();
  if (!raw || typeof raw !== "object") return base;
  const p = raw ;
  return {
    preferredLanguage: normalizeAppLanguage(p.preferredLanguage),
    tools: Array.isArray(p.tools) ? p.tools.filter((x) => typeof x === "string") : [],
    intolerances: Array.isArray(p.intolerances) ? p.intolerances.filter((x) => typeof x === "string") : [],
    dietPresets: Array.isArray(p.dietPresets) ? p.dietPresets.filter((x) => typeof x === "string") : [],
    cookingLevel: p.cookingLevel === "principiante" || p.cookingLevel === "intermedio" ? p.cookingLevel : "nivel_cero",
    weeklyBudgetEuros: typeof p.weeklyBudgetEuros === "number" && Number.isFinite(p.weeklyBudgetEuros) ? p.weeklyBudgetEuros : base.weeklyBudgetEuros,
    studentMode: typeof p.studentMode === "boolean" ? p.studentMode : base.studentMode,
    hasCompletedOnboarding: p.hasCompletedOnboarding === true,
    appTutorialCompleted: p.appTutorialCompleted === true,
    premiumTutorialCompleted: p.premiumTutorialCompleted === true,
    functionalDiversity: p.functionalDiversity === true,
    visualSupport: ["pictograms", "photos", "text"].includes(_nullishCoalesce(p.visualSupport, () => ( ""))) ? p.visualSupport : "auto",
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function rowToProfile(r) {
  return {
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    plan: _nullishCoalesce((r.plan ), () => ( "free")),
    isCreator: !!r.is_creator,
    subscriptionStatus: _nullishCoalesce((r.subscription_status ), () => ( "none")),
    stripeCustomerId: r.stripe_customer_id,
    stripeSubscriptionId: r.stripe_subscription_id,
    premiumExpiresAt: r.premium_expires_at,
    preferences: normalizePreferences(r.preferences),
  };
}

const SELECT_COLS =
  "id, email, display_name, plan, is_creator, subscription_status, stripe_customer_id, stripe_subscription_id, premium_expires_at, preferences";
const SELECT_COLS_LEGACY =
  "id, email, display_name, plan, is_creator, subscription_status, stripe_customer_id, stripe_subscription_id, preferences";

export const profileService = {
  async getOrCreate(uid) {
    const existing = await this.get(uid);
    if (existing) return existing;

    // Repair through the user's session and RLS without overwriting a profile
    // or copying privileges from editable user metadata.
    const { data, error: authError } = await supabase.auth.getUser();
    if (authError) throw authError;
    if (!data.user || data.user.id !== uid) throw new Error("No se pudo verificar la sesión. Vuelve a iniciar sesión.");
    const metadata = _nullishCoalesce(data.user.user_metadata, () => ( {}));
    const name = _nullishCoalesce(metadata.display_name, () => ( metadata.full_name));
    const { error } = await supabase.from("profiles").upsert({
      id: uid,
      email: _nullishCoalesce(data.user.email, () => ( null)),
      display_name: typeof name === "string" ? name.trim().slice(0, 60) : null,
      preferences: normalizePreferences(metadata.preferences) ,
      plan: "free",
      is_creator: false,
      subscription_status: "none",
    }, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw error;
    const profile = await this.get(uid);
    if (!profile) throw new Error("No se pudo recuperar tu perfil. Reinténtalo.");
    return profile;
  },

  async get(uid) {
    const { data, error } = await supabase
      .from("profiles")
      .select(SELECT_COLS)
      .eq("id", uid)
      .maybeSingle();
    if (error && String(error.message).includes("premium_expires_at")) {
      const { data: legacyData, error: legacyError } = await supabase
        .from("profiles")
        .select(SELECT_COLS_LEGACY)
        .eq("id", uid)
        .maybeSingle();
      if (legacyError) throw legacyError;
      return legacyData ? rowToProfile(legacyData ) : null;
    }
    if (error) throw error;
    return data ? rowToProfile(data ) : null;
  },

  async updateDisplayName(uid, displayName) {
    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", uid)
      .select(SELECT_COLS)
      .maybeSingle();
    if (error && String(error.message).includes("premium_expires_at")) {
      const { data: legacyData, error: legacyError } = await supabase
        .from("profiles")
        .update({ display_name: displayName })
        .eq("id", uid)
        .select(SELECT_COLS_LEGACY)
        .maybeSingle();
      if (legacyError) throw legacyError;
      return legacyData ? rowToProfile(legacyData ) : null;
    }
    if (error) throw error;
    return data ? rowToProfile(data ) : null;
  },

  async updatePreferences(uid, preferences) {
    const { data, error } = await supabase
      .from("profiles")
      .update({ preferences: preferences  })
      .eq("id", uid)
      .select(SELECT_COLS)
      .maybeSingle();
    if (error && String(error.message).includes("premium_expires_at")) {
      const { data: legacyData, error: legacyError } = await supabase
        .from("profiles")
        .update({ preferences: preferences  })
        .eq("id", uid)
        .select(SELECT_COLS_LEGACY)
        .maybeSingle();
      if (legacyError) throw legacyError;
      return legacyData ? rowToProfile(legacyData ) : null;
    }
    if (error) throw error;
    return data ? rowToProfile(data ) : null;
  },

  async completeOnboarding(uid, preferences) {
    return this.updatePreferences(uid, { ...preferences, hasCompletedOnboarding: true });
  },

  async completeAppTutorial(uid, preferences) {
    return this.updatePreferences(uid, { ...preferences, appTutorialCompleted: true });
  },

  async completePremiumTutorial(uid, preferences) {
    return this.updatePreferences(uid, {
      ...preferences,
      appTutorialCompleted: true,
      premiumTutorialCompleted: true,
    });
  },

  async saveInitialPreferences(
    uid,
    email,
    displayName,
    preferences
  ) {
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const updated = await this.updatePreferences(uid, preferences);
        if (updated) return updated;

        const { data, error } = await supabase
          .from("profiles")
          .upsert(
            {
              id: uid,
              email,
              display_name: displayName,
              preferences: preferences ,
            },
            { onConflict: "id" }
          )
          .select(SELECT_COLS)
          .maybeSingle();

        if (error && String(error.message).includes("premium_expires_at")) {
          const { data: legacyData, error: legacyError } = await supabase
            .from("profiles")
            .upsert(
              {
                id: uid,
                email,
                display_name: displayName,
                preferences: preferences ,
              },
              { onConflict: "id" }
            )
            .select(SELECT_COLS_LEGACY)
            .maybeSingle();
          if (legacyError) throw legacyError;
          return legacyData ? rowToProfile(legacyData ) : null;
        }
        if (error) throw error;
        return data ? rowToProfile(data ) : null;
      } catch (error) {
        lastError = error;
        await sleep(350);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("No se pudo guardar el perfil inicial");
  },

};
