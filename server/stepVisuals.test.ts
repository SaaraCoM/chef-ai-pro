// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { extractStepConcepts, parseImageCommand, visualRequestSchema, resolveStepVisuals, type VisualRequest } from "./stepVisuals";
import { generateRecipeImage } from "../lib/image-service";
vi.mock("../lib/image-service", () => ({ generateRecipeImage: vi.fn() }));
const input: VisualRequest = { mode: "pictograms", language: "es", stepText: "Corta tomate y mezcla con arroz.", ingredients: ["2 tomate", "100 g arroz"] };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("ARASAAC_ENABLED", "true"); vi.stubEnv("PEXELS_API_KEY", "server-test-key"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
it("keeps actions and ingredients in instruction order", () => {
  expect(extractStepConcepts(input)).toEqual(["cortar", "tomate", "mezclar", "arroz"]);
});
it("keeps the cutting action and resolves plural ingredients", () => {
  expect(extractStepConcepts({
    mode: "pictograms",
    language: "es",
    stepText: "Corta las cebollas en trozos pequeños.",
    ingredients: ["2 cebollas"],
  })).toEqual(["cortar", "cebolla"]);
});
it("parses API_IMAGE as data and searches Spanish ingredient terms directly", async () => {
  const command = '[API_IMAGE: {"query":"cebolla", "type":"pictogram"}]';
  expect(parseImageCommand(command)).toEqual({ query: "cebolla", type: "pictogram" });
  const fetcher = vi.fn(async (_url: string) => new Response(JSON.stringify([{ _id: 42, keywords: [{ keyword: "cebolla" }] }])));
  vi.stubGlobal("fetch", fetcher);
  const result = await resolveStepVisuals(visualRequestSchema.parse({ command }));
  expect(fetcher.mock.calls[0][0]).toContain("/es/bestsearch/cebolla");
  expect(result[0]).toMatchObject({ altText: "cebolla", url: "https://static.arasaac.org/pictograms/42/42_500.png" });
});
it.each([
  '![](https://example.com/a.png)', '<img src="a">',
  '[API_IMAGE: {"query":"https://evil.test", "type":"photo"}]',
  '[API_IMAGE: {"query":"arroz", "type":"video"}]',
  '[API_IMAGE: {"query":"arroz", "type":"photo", "url":"https://evil.test"}]',
  '[API_IMAGE: invalid]',
])("rejects invalid visual command %s", (command) => {
  expect(visualRequestSchema.safeParse({ command }).success).toBe(false);
});
it("chooses culinary cutting over paper cutting, and retains missing labels", async () => {
  const fetcher = vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("cortar") ? [
    { _id: 2547, keywords: [{ keyword: "cortar" }], categories: ["educational task"] },
    { _id: 5975, keywords: [{ keyword: "cortar" }], categories: ["food", "cutlery"] },
  ] : []), { status: 200 }));
  vi.stubGlobal("fetch", fetcher);
  const result = await resolveStepVisuals(input);
  expect(result[0].url).toContain("/5975/");
  expect(result[1]).toMatchObject({ altText: "tomate", url: "", orderIndex: 1 });
  expect(fetcher.mock.calls[0][0]).toContain("/bestsearch/");
});
it("generates a simple pictogram when ARASAAC has no match", async () => {
  vi.mocked(generateRecipeImage).mockResolvedValue({
    success: true,
    imageUrl: "data:image/png;base64,generated",
    provider: "test",
    promptUsed: "test",
  });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([]))));
  const result = await resolveStepVisuals({ ...input, stepText: "Añade dragonfruit", ingredients: ["dragonfruit"] });
  expect(generateRecipeImage).toHaveBeenCalledWith(expect.objectContaining({
    type: "ARASSAC_PICTOGRAM",
    promptText: expect.stringContaining("dragonfruit"),
  }));
  expect(result[0]).toMatchObject({ type: "pictogram", url: "data:image/png;base64,generated", altText: "dragonfruit" });
});
it("validates error objects even when the upstream returns HTTP 200", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "error", err: "failed" }))));
  await expect(resolveStepVisuals({ ...input, stepText: "Pela pera.", ingredients: [] })).rejects.toThrow();
});
it("does not cache a transient upstream error", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 }))
    .mockResolvedValueOnce(new Response(JSON.stringify([{ _id: 100, keywords: [{ keyword: "hervir" }] }])));
  vi.stubGlobal("fetch", fetcher);
  const request = { ...input, stepText: "Hierve agua", ingredients: [] };
  await expect(resolveStepVisuals(request)).rejects.toThrow();
  expect((await resolveStepVisuals(request))[0].url).toContain("/100/");
});
it("requires explicit ARASAAC configuration before calling the provider", async () => {
  vi.stubEnv("ARASAAC_ENABLED", "false");
  const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
  await expect(resolveStepVisuals(input)).rejects.toMatchObject({ status: 503 });
  expect(fetcher).not.toHaveBeenCalled();
});
it("calls Pexels with a server key and preserves author attribution", async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ photos: [{ id: 1, photographer: "Example photographer", url: "https://www.pexels.com/photo/1", alt: "Mixing food", src: { landscape: "https://images.pexels.com/photos/1/example.jpg" } }] })));
  vi.stubGlobal("fetch", fetcher);
  const result = await resolveStepVisuals({ ...input, mode: "photos", stepText: "Mix rice" });
  expect(fetcher).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ headers: { Authorization: "server-test-key" } }));
  expect(result[0].attribution?.author).toBe("Example photographer");
});
