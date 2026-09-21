

 




















export const defaultRegistrationSurvey = () => ({
  mainGoal: "ahorrar",
  cookingFrequency: "varias_veces_semana",
  planningStyle: "planifico_basico",
  householdSize: 1,
  maxCookingTime: "15_30",
});

const MAIN_GOALS = ["ahorrar", "comer_mejor", "aprender", "ganar_tiempo"];
const COOKING_FREQUENCIES = ["casi_nunca", "varias_veces_semana", "cada_dia"];
const PLANNING_STYLES = ["improviso", "planifico_basico", "batch_cooking"];
const COOKING_TIME_LIMITS = ["menos_15", "15_30", "30_45", "mas_45"];

export class RegistrationSurveyNormalizer {
  static normalize(raw) {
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

   static pick(value, allowed, fallback) {
    return typeof value === "string" && allowed.includes(value ) ? (value ) : fallback;
  }

   static clampInteger(value, min, max, fallback) {
    const parsed = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  }
}
