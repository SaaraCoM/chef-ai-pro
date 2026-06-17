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

const MAIN_GOALS: MainCookingGoal[] = ["ahorrar", "comer_mejor", "aprender", "ganar_tiempo"];
const COOKING_FREQUENCIES: CookingFrequency[] = ["casi_nunca", "varias_veces_semana", "cada_dia"];
const PLANNING_STYLES: PlanningStyle[] = ["improviso", "planifico_basico", "batch_cooking"];
const COOKING_TIME_LIMITS: CookingTimeLimit[] = ["menos_15", "15_30", "30_45", "mas_45"];

export class RegistrationSurveyNormalizer {
  static normalize(raw: Partial<RegistrationSurvey> | null | undefined): RegistrationSurvey {
    const fallback = defaultRegistrationSurvey();
    if (!raw) return fallback;

    return {
      mainGoal: this.pick(raw.mainGoal, MAIN_GOALS, fallback.mainGoal),
      cookingFrequency: this.pick(raw.cookingFrequency, COOKING_FREQUENCIES, fallback.cookingFrequency),
      planningStyle: this.pick(raw.planningStyle, PLANNING_STYLES, fallback.planningStyle),
      householdSize: this.clampInteger(raw.householdSize, 1, 8, fallback.householdSize),
      maxCookingTime: this.pick(raw.maxCookingTime, COOKING_TIME_LIMITS, fallback.maxCookingTime),
    };
  }

  private static pick<T extends string>(value: unknown, allowed: T[], fallback: T): T {
    return typeof value === "string" && allowed.includes(value as T) ? (value as T) : fallback;
  }

  private static clampInteger(value: unknown, min: number, max: number, fallback: number): number {
    const parsed = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  }
}
