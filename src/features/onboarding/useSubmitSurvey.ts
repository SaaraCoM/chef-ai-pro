import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { useAuthStore } from "@/features/auth/authStore";
import type { SurveyFormData } from "@/features/onboarding/surveySchema";

type JsonObject = Record<string, Json>;
type SurveyUpsert = Database["public"]["Tables"]["registration_survey_responses"]["Insert"] & {
  responses: Json;
};

function isJsonObject(value: unknown): value is JsonObject {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function buildPreferences(currentPreferences: unknown, survey: SurveyFormData): JsonObject {
  const base = isJsonObject(currentPreferences) ? currentPreferences : {};
  return {
    ...base,
    onboarding: {
      role: survey.role,
      goals: survey.goals,
      experienceLevel: survey.experienceLevel,
      discoverySources: survey.discoverySources,
    },
    hasCompletedOnboarding: true,
  };
}

export function useSubmitSurvey() {
  const navigate = useNavigate();
  const setHasCompletedOnboarding = useAuthStore((state) => state.setHasCompletedOnboarding);

  return useMutation({
    mutationFn: async (survey: SurveyFormData): Promise<void> => {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) throw new Error("No hay usuario autenticado.");

      const userId = userData.user.id;
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("preferences")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) throw profileError;

      const preferences = buildPreferences(profile?.preferences, survey);
      const surveyRow: SurveyUpsert = {
        user_id: userId,
        responses: survey as unknown as Json,
        cooking_level: "nivel_cero",
        weekly_budget_euros: 25,
        student_mode: true,
        main_goal: "aprender",
        cooking_frequency: "varias_veces_semana",
        planning_style: "planifico_basico",
        household_size: 1,
        max_cooking_time: "15_30",
        raw_preferences: preferences,
        raw_survey: survey as unknown as Json,
      };

      const { error: surveyError } = await supabase
        .from("registration_survey_responses")
        .upsert(surveyRow, { onConflict: "user_id" });

      if (surveyError) throw surveyError;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          preferences,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId);

      if (updateError) throw updateError;
    },
    onSuccess: () => {
      setHasCompletedOnboarding(true);
      navigate("/app", { replace: true });
    },
    onError: (error) => {
      // Supabase devuelve errores separados para sesion, RLS, constraints y red.
      // La UI que consuma el hook puede leer mutation.error para mostrar un mensaje amigable.
      console.error("Error al guardar la encuesta de onboarding", error);
    },
  });
}

