import type { Database, Json } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { RegistrationSurveyNormalizer, type RegistrationSurveyPayload } from "@/models/registrationSurvey";

type RegistrationSurveyInsert = Database["public"]["Tables"]["registration_survey_responses"]["Insert"];

export const registrationSurveyService = {
  async save(payload: RegistrationSurveyPayload): Promise<void> {
    const survey = RegistrationSurveyNormalizer.normalize(payload.survey);
    const row: RegistrationSurveyInsert = {
      user_id: payload.userId,
      email: payload.email,
      display_name: payload.displayName,
      cooking_level: payload.preferences.cookingLevel,
      weekly_budget_euros: payload.preferences.weeklyBudgetEuros,
      student_mode: payload.preferences.studentMode,
      main_goal: survey.mainGoal,
      cooking_frequency: survey.cookingFrequency,
      planning_style: survey.planningStyle,
      household_size: survey.householdSize,
      max_cooking_time: survey.maxCookingTime,
      diet_presets: payload.preferences.dietPresets,
      intolerances: payload.preferences.intolerances,
      tools: payload.preferences.tools,
      raw_preferences: payload.preferences as unknown as Json,
      raw_survey: survey as unknown as Json,
    };

    const { error } = await supabase.from("registration_survey_responses").upsert(row, { onConflict: "user_id" });

    if (error) throw error;
  },
};
