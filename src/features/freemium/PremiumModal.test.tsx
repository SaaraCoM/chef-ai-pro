import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { languageService } from "@/services/languageService";
import { PremiumModal } from "./PremiumModal";

describe("PremiumModal for Batch Cooking", () => {
  beforeEach(() => languageService.setLanguage("es"));

  it("shows the required upgrade copy and closes with the secondary action", () => {
    const onOpenChange = vi.fn();
    render(
      <MemoryRouter>
        <LanguageProvider>
          <PremiumModal
            open
            onOpenChange={onOpenChange}
            title="Función Premium"
            description="Necesitas una suscripción Premium para generar y guardar planes semanales de batch cooking con su lista de la compra."
            primaryLabel="Mejorar a Premium"
            secondaryLabel="Ahora no"
          />
        </LanguageProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Función Premium" })).toBeInTheDocument();
    expect(screen.getByText(/Necesitas una suscripción Premium/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Mejorar a Premium/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ahora no" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

