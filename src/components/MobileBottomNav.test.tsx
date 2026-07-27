import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { languageService } from "@/services/languageService";
import { useAuthStore } from "@/features/auth/authStore";
import { MobileBottomNav } from "./MobileBottomNav";

describe("MobileBottomNav", () => {
  beforeEach(() => {
    languageService.setLanguage("es");
    useAuthStore.setState({
      user: { uid: crypto.randomUUID(), email: "test@example.com", displayName: "Test" },
      initialized: true,
    });
  });

  afterEach(() => {
    useAuthStore.setState({ user: null });
    languageService.resetToPublicDefault();
  });

  it("shows the five requested mobile destinations", () => {
    render(
      <LanguageProvider>
        <MemoryRouter initialEntries={["/fridge"]}>
          <MobileBottomNav />
        </MemoryRouter>
      </LanguageProvider>,
    );

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Mis recetas" })).toHaveAttribute("href", "/saved");
    expect(screen.getByRole("link", { name: "Crear receta" })).toHaveAttribute("href", "/generate");
    expect(screen.getByRole("link", { name: "Mi nevera" })).toHaveAttribute("href", "/fridge");
    expect(screen.getByRole("link", { name: "Importar" })).toHaveAttribute("href", "/import");
    expect(screen.getByRole("link", { name: "Plan semanal" })).toHaveAttribute("href", "/planner");
  });
});
