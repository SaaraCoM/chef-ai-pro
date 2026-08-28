import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { useAuthStore } from "@/features/auth/authStore";
import LandingPage from "@/pages/LandingPage";
import { RootRoute } from "./router";

vi.mock("@/components/Seo", () => ({ Seo: () => null }));
vi.mock("@/services/analyticsService", () => ({ analyticsService: { capture: vi.fn() } }));

describe("public entry routing", () => {
  afterEach(() => useAuthStore.setState({ user: null, initialized: false }));

  it("returns an existing session to the app home", async () => {
    useAuthStore.setState({
      user: { uid: crypto.randomUUID(), email: "cook@example.com", displayName: "Cook" },
      initialized: true,
    });
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<RootRoute />} />
          <Route path="/app" element={<p>App home</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText("App home")).toBeInTheDocument();
  });

  it("sends the public recipe-generator CTA to login", () => {
    render(
      <LanguageProvider>
        <MemoryRouter>
          <LandingPage />
        </MemoryRouter>
      </LanguageProvider>,
    );
    expect(screen.getByRole("link", { name: /Try the recipe generator/i })).toHaveAttribute("href", "/login");
  });
});
