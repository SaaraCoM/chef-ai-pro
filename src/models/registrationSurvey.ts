import type { UserPreferences } from "@/models/appUser";

export type CookingFrequency = "casi_nunca" | "varias_veces_semana" | "cada_dia";
export type PlanningStyle = "improviso" | "planifico_basico" | "batch_cooking";
export type MainCookingGoal = "ahorrar" | "comer_mejor" | "aprender" | "ganar_tiempo";
export type CookingTimeLimit = "menos_15" | "15_30" | "30_45" | "mas_45";

export interface RegistrationSurvey {
  mainGoal: MainCookingGoal;
  cookingFrequency: CookingFrequency;
  planningStyle: PlanningStyle;
  householdSize: number;
  maxCookingTime: CookingTimeLimit;
}

export interface RegistrationSurveyPayload {
  userId: string;
  email: string | null;
  displayName: string;
  preferences: UserPreferences;
  survey: RegistrationSurvey;
}

export const defaultRegistrationSurvey = (): RegistrationSurvey => ({
  mainGoal: "ahorrar",
  cookingFrequency: "varias_veces_semana",
  planningStyle: "planifico_basico",
  householdSize: 1,
  maxCookingTime: "15_30",
});

