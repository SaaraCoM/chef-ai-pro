import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { AssistantAnswer } from "./AssistantAnswer";
import { requestImageCommand } from "@/services/stepVisualService";
vi.mock("@/services/stepVisualService", () => ({ requestImageCommand: vi.fn() }));
vi.mock("@/features/auth/authStore", () => ({ useAuthStore: (selector: (state: unknown) => unknown) => selector({ user: { uid: "user" } }) }));
beforeEach(() => { vi.resetAllMocks(); });
function show(answer: string) {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AssistantAnswer answer={answer} /></QueryClientProvider>);
}
it("renders sections, steps and real visual commands without raw tokens", async () => {
  vi.mocked(requestImageCommand).mockResolvedValue([{ id: "1", url: "https://static.arasaac.org/pictograms/2594/2594_500.png", altText: "tomate", type: "pictogram", orderIndex: 0 }]);
  show('# Preparación\n1. Lava el tomate\n2. Corta en dados\n[API_IMAGE: {"query":"tomate","type":"pictogram"}]');
  expect(screen.getByRole("heading", { name: "Preparación" })).toBeVisible();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  const image = await screen.findByRole("img", { name: "tomate" });
  expect(image).toHaveAttribute("src", expect.stringContaining("static.arasaac.org"));
  expect(screen.queryByText(/API_IMAGE/)).not.toBeInTheDocument();
  fireEvent.error(image);
  expect(screen.getByText("Imagen no disponible: tomate")).toBeVisible();
});
it("does not render model HTML, arbitrary image URLs or malformed commands", () => {
  const { container } = show('<img src="https://evil.test/tracker">\n![](https://evil.test/tracker)\n[API_IMAGE: invalid]');
  expect(container.querySelector("img")).toBeNull();
  expect(requestImageCommand).not.toHaveBeenCalled();
  expect(screen.getByText("No se pudo interpretar la referencia visual.")).toBeVisible();
});
it("can retry provider errors", async () => {
  vi.mocked(requestImageCommand).mockRejectedValueOnce(new Error("503")).mockResolvedValue([]);
  show('[API_IMAGE: {"query":"arroz","type":"photo"}]');
  fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("Imagen no disponible: arroz")).toBeVisible();
});
