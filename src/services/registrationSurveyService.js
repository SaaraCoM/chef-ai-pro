
import { supabase } from "@/integrations/supabase/client";
import { RegistrationSurveyNormalizer, } from "@/models/registrationSurvey";



export const registrationSurveyService = {
  async save(payload) {
    const survey = RegistrationSurveyNormalizer.normalize(payload.survey);
    const row = {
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
      raw_preferences: payload.preferences ,
      raw_survey: survey ,
    };

    const { error } = await supabase.from("registration_survey_responses").upsert(row, { onConflict: "user_id" });

    if (error) throw error;
  },
};
