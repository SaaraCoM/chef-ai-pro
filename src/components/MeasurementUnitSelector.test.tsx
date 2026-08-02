import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { languageService } from "@/services/languageService";
import { MeasurementUnitSelector } from "./MeasurementUnitSelector";

describe("MeasurementUnitSelector", () => {
  beforeEach(() => languageService.setLanguage("es"));
  afterEach(() => languageService.resetToPublicDefault());

  it("renders a labeled radio group with grams selected", () => {
    render(
      <LanguageProvider>
        <MeasurementUnitSelector idPrefix="test-unit" value="grams" onChange={() => undefined} />
      </LanguageProvider>,
    );

    expect(screen.getByRole("radiogroup", { name: "Unidad de medida de la receta" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(6);
    expect(screen.getByRole("radio", { name: "Gramos (g)" })).toBeChecked();
  });

  it("reports the selected unit", () => {
    const onChange = vi.fn();
    render(
      <LanguageProvider>
        <MeasurementUnitSelector idPrefix="test-unit" value="grams" onChange={onChange} />
      </LanguageProvider>,
    );

    fireEvent.click(screen.getByText("Onzas EE. UU. (oz)"));
    expect(onChange).toHaveBeenCalledWith("us_ounces");
  });
});
