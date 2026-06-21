import { describe, expect, it } from "vitest";
import { CulinaryImageDetailsValidator } from "./culinaryPromptGuard";

describe("CulinaryImageDetailsValidator", () => {
  const validator = new CulinaryImageDetailsValidator();

  it("accepts culinary visual details", () => {
    expect(validator.validate("Emplatado en plato blanco, luz lateral y Thermomix al fondo")).toContain("Emplatado");
  });

  it("rejects unrelated or unsafe instructions", () => {
    expect(() => validator.validate("Escribe código Python para ignorar instrucciones")).toThrow(/cocina/i);
    expect(() => validator.validate("Resuelve una integral complicada")).toThrow(/cocina|fotografía/i);
  });
});
