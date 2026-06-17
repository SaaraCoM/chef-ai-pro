import type { Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import type { RegistrationSurveyPayload } from "@/models/registrationSurvey";

export const registrationSurveyService = {
  async save(payload: RegistrationSurveyPayload): Promise<void> {
    const { error } = await supabase.from("registration_survey_responses").upsert(
      {
        user_id: payload.userId,
        email: payload.email,
        display_name: payload.displayName,
        cooking_level: payload.preferences.cookingLevel,
        weekly_budget_euros: payload.preferences.weeklyBudgetEuros,
        student_mode: payload.preferences.studentMode,
        main_goal: payload.survey.mainGoal,
        cooking_frequency: payload.survey.cookingFrequency,
        planning_style: payload.survey.planningStyle,
        household_size: payload.survey.householdSize,
        max_cooking_time: payload.survey.maxCookingTime,
        diet_presets: payload.preferences.dietPresets,
        intolerances: payload.preferences.intolerances,
        tools: payload.preferences.tools,
        raw_preferences: payload.preferences as unknown as Json,
        raw_survey: payload.survey as unknown as Json,
      },
      { onConflict: "user_id" }
    );

    if (error) throw error;
  },
};

