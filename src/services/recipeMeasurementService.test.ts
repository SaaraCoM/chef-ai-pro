import { describe, expect, it } from "vitest";
import {
  convertMeasurement,
  formatMeasurementText,
  inferMeasurementUnit,
} from "./recipeMeasurementService";

describe("recipeMeasurementService", () => {
  it("converts mass and volume without changing their physical dimension", () => {
    expect(convertMeasurement(500, "g", "us_ounces")).toEqual({ quantity: 17.64, unit: "oz" });
    expect(convertMeasurement(240, "ml", "cups")).toEqual({ quantity: 1, unit: "cup" });
    expect(convertMeasurement(500, "g", "cups")).toEqual({ quantity: 500, unit: "g" });
  });

  it("uses the same conversion inside preparation instructions", () => {
    expect(formatMeasurementText("Añade 240 ml de caldo y 500 g de pollo.", "cups", "es"))
      .toBe("Añade 1 taza de caldo y 500 g de pollo.");
    expect(formatMeasurementText("Mezcla 1 1/2 tazas de leche.", "tablespoons", "es"))
      .toBe("Mezcla 24 cdas de leche.");
  });

  it("scales instruction quantities from the base servings before converting units", () => {
    expect(formatMeasurementText("\u0041\u00f1ade 250 ml de caldo y 100 g de pollo.", "grams", "es", 2))
      .toBe("\u0041\u00f1ade 500 ml de caldo y 200 g de pollo.");
    expect(formatMeasurementText("\u0041\u00f1ade 250 ml de caldo.", "cups", "es", 2))
      .toBe("\u0041\u00f1ade 2,08 tazas de caldo.");
  });

  it("infers a stable default for an existing recipe", () => {
    expect(inferMeasurementUnit([{ name: "Caldo", quantity: 2, unit: "tazas", substitutions: [], budgetSubstitutions: [] }])).toBe("cups");
    expect(inferMeasurementUnit([{ name: "Harina", quantity: 200, unit: "g", substitutions: [], budgetSubstitutions: [] }])).toBe("grams");
  });
});
