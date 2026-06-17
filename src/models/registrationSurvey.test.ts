import { describe, expect, it } from "vitest";
import { RegistrationSurveyNormalizer } from "./registrationSurvey";

describe("RegistrationSurveyNormalizer", () => {
  it("keeps valid survey values", () => {
    const survey = RegistrationSurveyNormalizer.normalize({
      mainGoal: "aprender",
      cookingFrequency: "cada_dia",
      planningStyle: "batch_cooking",
      householdSize: 4,
      maxCookingTime: "30_45",
    });

    expect(survey).toEqual({
      mainGoal: "aprender",
      cookingFrequency: "cada_dia",
      planningStyle: "batch_cooking",
      householdSize: 4,
      maxCookingTime: "30_45",
    });
  });

  it("replaces invalid values with safe defaults", () => {
    const survey = RegistrationSurveyNormalizer.normalize({
      mainGoal: "otro" as never,
      cookingFrequency: "nunca" as never,
      planningStyle: "caos" as never,
      householdSize: 200,
      maxCookingTime: "todo_el_dia" as never,
    });

    expect(survey).toEqual({
      mainGoal: "ahorrar",
      cookingFrequency: "varias_veces_semana",
      planningStyle: "planifico_basico",
      householdSize: 8,
      maxCookingTime: "15_30",
    });
  });
});
