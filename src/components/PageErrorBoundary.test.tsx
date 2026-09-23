import { lazy, Suspense } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageErrorBoundary } from "./PageErrorBoundary";

afterEach(() => vi.restoreAllMocks());

describe("PageErrorBoundary", () => {
  it("renders a healthy page", () => {
    render(<PageErrorBoundary><p>Recetas guardadas</p></PageErrorBoundary>);
    expect(screen.getByText("Recetas guardadas")).toBeInTheDocument();
  });

  it("recovers a rejected lazy import through an explicit reload without loops", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onReload = vi.fn();
    const Page = lazy(() => Promise.reject(new TypeError("Failed to fetch dynamically imported module")));
    render(
      <PageErrorBoundary onReload={onReload}>
        <Suspense fallback={<p>Cargando</p>}><Page /></Suspense>
      </PageErrorBoundary>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido cargar la página");
    expect(onReload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Recargar página" }));
    expect(onReload).toHaveBeenCalledTimes(1);
  });
});
