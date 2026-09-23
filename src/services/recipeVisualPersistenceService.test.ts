import { beforeEach, expect, it, vi } from "vitest";
import { recipeSchema } from "@/models/recipe";
import { enrichRecipeWithPictograms } from "./recipeVisualPersistenceService";
import { requestImageCommand, requestStepVisuals } from "./stepVisualService";
vi.mock("./stepVisualService", () => ({ requestImageCommand: vi.fn(), requestStepVisuals: vi.fn() }));
const visual = { id: "tomato", url: "https://static.arasaac.org/pictograms/42/42_500.png", type: "pictogram" as const, altText: "tomate", orderIndex: 0 };
const recipe = () => recipeSchema.parse({ title: "Tomate", summary: {}, keyPoints: {}, ingredients: [{ name: "tomate", quantity: 2 }], steps: [{ text: "Corta el tomate" }] });
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requestImageCommand).mockResolvedValue([visual]);
  vi.mocked(requestStepVisuals).mockResolvedValue([visual]);
});
it("resolves ingredients and steps, including legacy steps without ingredient metadata", async () => {
  const input = recipe();
  const result = await enrichRecipeWithPictograms(input);
  expect(requestImageCommand).toHaveBeenCalledWith("tomate", "pictogram");
  expect(requestStepVisuals).toHaveBeenCalledWith("pictograms", "Corta el tomate", ["tomate"], "es");
  expect(result.ingredientVisuals).toEqual([[visual]]);
  expect(result.steps[0].visuals).toEqual([visual]);
  expect(result.pictogramsUnavailable).toBe(false);
  expect(input.steps[0].visuals).toEqual([]);
});
it("reuses stored step pictograms", async () => {
  const input = recipe(); input.steps[0].visuals = [visual];
  await enrichRecipeWithPictograms(input);
  expect(requestStepVisuals).not.toHaveBeenCalled();
});
it("replaces saved AI pictograms with catalogue results", async () => {
  const input = recipe();
  input.steps[0].visuals = [{ ...visual, url: "data:image/png;base64,old" }];
  const result = await enrichRecipeWithPictograms(input);
  expect(requestStepVisuals).toHaveBeenCalledTimes(1);
  expect(result.steps[0].visuals).toEqual([visual]);
});
it("keeps text and flags provider failures", async () => {
  vi.mocked(requestImageCommand).mockRejectedValue(new Error("offline"));
  vi.mocked(requestStepVisuals).mockRejectedValue(new Error("offline"));
  const result = await enrichRecipeWithPictograms(recipe());
  expect(result.pictogramsUnavailable).toBe(true);
  expect(result.steps[0].text).toBe("Corta el tomate");
});
it("flags text-only placeholders as missing pictograms", async () => {
  vi.mocked(requestImageCommand).mockResolvedValue([{ ...visual, url: "" }]);
  vi.mocked(requestStepVisuals).mockResolvedValue([]);
  expect((await enrichRecipeWithPictograms(recipe())).pictogramsUnavailable).toBe(true);
});
