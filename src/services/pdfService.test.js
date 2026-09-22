 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { recipeSchema } from "@/models/recipe";
import { pdfService } from "./pdfService";
import { requestImageCommand, requestStepVisuals } from "./stepVisualService";
vi.mock("./stepVisualService", () => ({ requestImageCommand: vi.fn(), requestStepVisuals: vi.fn() }));
const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";
const visual = { id: "tomato", url: png, type: "pictogram" , altText: "tomate", orderIndex: 0,
  attribution: { author: "ARASAAC", sourceUrl: "https://arasaac.org/", licenseUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/" } };
const recipe = () => recipeSchema.parse({ title: "Tomate", summary: {}, keyPoints: {}, ingredients: [{ name: "tomate", quantity: 2 }], steps: [{ text: "Corta el tomate" }] });
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requestImageCommand).mockResolvedValue([visual]);
  vi.mocked(requestStepVisuals).mockResolvedValue([visual]);
});
it.each([true, false])("embeds ingredient and step images in a real PDF (advanced=%s)", async (advanced) => {
  const warning = vi.fn();
  const blob = await pdfService.buildBlob(recipe(), { advanced, functionalDiversity: true, onMissingPictograms: warning });
  const pdf = await blob.text();
  expect(pdf).toContain("%PDF-");
  expect(pdf).toContain("/Subtype /Image");
  expect(_optionalChain([pdf, 'access', _ => _.match, 'call', _2 => _2(/\/I\d+ Do/g), 'optionalAccess', _3 => _3.length])).toBe(2);
  expect(pdf).toContain("ARASAAC");
  expect(pdf).toContain("creativecommons.org");
  expect(warning).not.toHaveBeenCalled();
});
it("respects text-only export even for an accessible profile", async () => {
  const pdf = await (await pdfService.buildBlob(recipe(), { functionalDiversity: true, pictograms: false })).text();
  expect(pdf).not.toContain("/Subtype /Image");
  expect(requestImageCommand).not.toHaveBeenCalled();
});
it("preserves the recipe and reports unsupported images", async () => {
  vi.mocked(requestImageCommand).mockResolvedValue([{ ...visual, url: "data:image/png;base64,broken" }]);
  vi.mocked(requestStepVisuals).mockResolvedValue([]);
  const warning = vi.fn();
  const pdf = await (await pdfService.buildBlob(recipe(), { pictograms: true, onMissingPictograms: warning })).text();
  expect(pdf).toContain("Corta el tomate");
  expect(warning).toHaveBeenCalledTimes(1);
});
it("paginates long accessible recipes while retaining all pictograms", async () => {
  const input = recipe(); input.steps = Array.from({ length: 16 }, () => ({ ...input.steps[0], visuals: [visual] }));
  const pdf = await (await pdfService.buildBlob(input, { pictograms: true })).text();
  expect(_optionalChain([pdf, 'access', _4 => _4.match, 'call', _5 => _5(/\/I\d+ Do/g), 'optionalAccess', _6 => _6.length])).toBe(17);
  expect(pdf.match(/\/Type \/Page\b/g).length).toBeGreaterThan(3);
});
