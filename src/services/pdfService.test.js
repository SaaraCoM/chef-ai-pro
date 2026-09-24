 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { recipeSchema } from "@/models/recipe";
import { pdfService } from "./pdfService";
import { requestImageCommand, requestStepVisuals } from "./stepVisualService";
vi.mock("./stepVisualService", () => ({ requestImageCommand: vi.fn(), requestStepVisuals: vi.fn() }));
const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP438AAAAQBAYDFKhhdAAAAAElFTkSuQmCC";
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
it("selects the accessible template from the profile despite an old visual override", async () => {
  const pdf = await (await pdfService.buildBlob(recipe(), { functionalDiversity: true, pictograms: false })).text();
  expect(pdf).toContain("/Subtype /Image");
  expect(requestImageCommand).toHaveBeenCalled();
});
it("preserves the recipe and reports unsupported images", async () => {
  vi.mocked(requestImageCommand).mockResolvedValue([{ ...visual, url: "data:image/png;base64,broken" }]);
  vi.mocked(requestStepVisuals).mockResolvedValue([]);
  const warning = vi.fn();
  const pdf = await (await pdfService.buildBlob(recipe(), { functionalDiversity: true, onMissingPictograms: warning })).text();
  expect(pdf).toContain("Corta el tomate");
  expect(warning).toHaveBeenCalledTimes(1);
});
it("paginates long accessible recipes while retaining all pictograms", async () => {
  const input = recipe(); input.steps = Array.from({ length: 16 }, () => ({ ...input.steps[0], visuals: [visual] }));
  const pdf = await (await pdfService.buildBlob(input, { functionalDiversity: true })).text();
  expect(_optionalChain([pdf, 'access', _4 => _4.match, 'call', _5 => _5(/\/I\d+ Do/g), 'optionalAccess', _6 => _6.length])).toBe(17);
  expect(pdf.match(/\/Type \/Page\b/g).length).toBeGreaterThan(3);
});

it("uses photos without requesting pictograms when diversity is off", async () => {
  const input = recipe(); input.coverImageUrl = png; input.steps[0].imageUrl = png;
  const pdf = await (await pdfService.buildBlob(input, { functionalDiversity: false, pictograms: true })).text();
  expect(_optionalChain([pdf, 'access', _7 => _7.match, 'call', _8 => _8(/\/I\d+ Do/g), 'optionalAccess', _9 => _9.length])).toBe(2);
  expect(requestImageCommand).not.toHaveBeenCalled();
  expect(requestStepVisuals).not.toHaveBeenCalled();
  expect(pdf).not.toContain("Premium");
});
it("retains the end of unusually long titles, ingredients and instructions", async () => {
  const input = recipe();
  input.title = "Receta ".repeat(200) + "FINAL_TITULO";
  input.ingredients[0].name = "tomate ".repeat(500) + "FINAL_INGREDIENTE";
  input.steps[0].instruction = "Corta el tomate. ".repeat(800) + "FINAL_PASO";
  const pdf = await (await pdfService.buildBlob(input)).text();
  for (const marker of ["FINAL_TITULO", "FINAL_INGREDIENTE", "FINAL_PASO"]) expect(pdf).toContain(marker);
  expect(pdf.match(/\/Type \/Page\b/g).length).toBeGreaterThan(5);
});
it.each([false, true])("renders template review artifacts (diversity=%s)", async (functionalDiversity) => {
  const input = recipeSchema.parse({
    title: "Ensalada de tomate",
    summary: { whatItIs: "Una ensalada sencilla de tomate con aceite de oliva.", estimatedTimeMinutes: 10 },
    keyPoints: {},
    ingredients: [{ name: "Tomate", quantity: 2, unit: "unidades" }, { name: "Aceite de oliva", quantity: 1, unit: "cucharada" },
      { name: "Sal", quantity: 1, unit: "pizca" }, { name: "Albahaca", quantity: 4, unit: "hojas" }],
    steps: [{ title: "Lava y corta el tomate", text: "Lava los tomates con agua y córtalos en trozos." },
      { title: "Aliña y sirve", text: "Añade aceite, sal y albahaca. Mezcla y sirve." }],
  });
  const blob = await pdfService.buildBlob(input, { functionalDiversity });
  expect(blob.size).toBeGreaterThan(1000);
  if (process.env.PDF_PREVIEW_DIR) {
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir(process.env.PDF_PREVIEW_DIR, { recursive: true });
    await writeFile(`${process.env.PDF_PREVIEW_DIR}/${functionalDiversity ? "accessible" : "standard"}.pdf`, Buffer.from(await blob.arrayBuffer()));
  }
});
