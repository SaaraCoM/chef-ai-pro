import { describe, expect, it } from "vitest";
import { getMeasurementUnitPrompt, normalizeMeasurementUnit } from "./measurementUnit";

describe("measurementUnit", () => {
  it("falls back safely to grams for missing or unknown values", () => {
    expect(normalizeMeasurementUnit(undefined)).toBe("grams");
    expect(normalizeMeasurementUnit("unknown")).toBe("grams");
  });

  it("keeps US and imperial fluid ounces distinct", () => {
    expect(getMeasurementUnitPrompt("us_ounces")).toContain("29,57 ml");
    expect(getMeasurementUnitPrompt("imperial_ounces")).toContain("28,41 ml");
  });
});
