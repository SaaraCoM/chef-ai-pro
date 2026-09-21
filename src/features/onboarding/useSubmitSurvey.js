 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";








function isJsonObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function buildPreferences(currentPreferences, survey) {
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
    surveyCompleted: true,
  };
}

export function useSubmitSurvey() {
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async (survey) => {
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

      const preferences = buildPreferences(_optionalChain([profile, 'optionalAccess', _ => _.preferences]), survey);
      const surveyRow = {
        user_id: userId,
        responses: survey ,
        cooking_level: "nivel_cero",
        weekly_budget_euros: 25,
        student_mode: true,
        main_goal: "aprender",
        cooking_frequency: "varias_veces_semana",
        planning_style: "planifico_basico",
        household_size: 1,
        max_cooking_time: "15_30",
        raw_preferences: preferences,
        raw_survey: survey ,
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
      navigate("/app", { replace: true });
    },
    onError: (error) => {
      // Supabase devuelve errores separados para sesion, RLS, constraints y red.
      // La UI que consuma el hook puede leer mutation.error para mostrar un mensaje amigable.
      console.error("Error al guardar la encuesta de onboarding", error);
    },
  });
}
