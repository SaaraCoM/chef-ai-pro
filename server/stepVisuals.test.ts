// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { extractStepConcepts, parseImageCommand, pictogramSearchTerms, visualRequestSchema, resolveStepVisuals, type VisualRequest } from "./stepVisuals";
import { generateRecipeImage } from "../lib/image-service";
vi.mock("../lib/image-service", () => ({ generateRecipeImage: vi.fn() }));
const input: VisualRequest = { mode: "pictograms", language: "es", stepText: "Corta tomate y mezcla con arroz.", ingredients: ["2 tomate", "100 g arroz"] };
beforeEach(() => { vi.resetAllMocks(); vi.stubEnv("ARASAAC_ENABLED", "true"); vi.stubEnv("PEXELS_API_KEY", "server-test-key"); });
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
it("chooses culinary cutting over paper cutting, and generates missing concepts", async () => {
  const fetcher = vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("cortar") ? [
    { _id: 2547, keywords: [{ keyword: "cortar" }], categories: ["educational task"] },
    { _id: 5975, keywords: [{ keyword: "cortar" }], categories: ["food", "cutlery"] },
  ] : []), { status: 200 }));
  vi.stubGlobal("fetch", fetcher);
  vi.mocked(generateRecipeImage).mockResolvedValue({ success: true, imageUrl: "data:image/png;base64,dGVzdA==", provider: "test", promptUsed: "test" });
  const result = await resolveStepVisuals(input);
  expect(result[0].url).toContain("/5975/");
  expect(result[1]).toMatchObject({ altText: "tomate", url: "data:image/png;base64,dGVzdA==", orderIndex: 1 });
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

it.each(["false", ""])("prioritizes ARASAAC despite a legacy disabled flag (%s)", async (enabled) => {
  vi.stubEnv("ARASAAC_ENABLED", enabled);
  vi.mocked(generateRecipeImage).mockResolvedValue({success:true,imageUrl:"data:image/png;base64,dGVzdA==",provider:"test",promptUsed:"test"});
  const fetcher=vi.fn(async () => new Response(JSON.stringify([{ _id: 2461, keywords: [{ keyword: `disabled-${enabled}` }] }])));vi.stubGlobal("fetch",fetcher);
  const result=await resolveStepVisuals({...input,query:`disabled-${enabled}`});
  expect(result[0].url).toContain("/2461/");
  expect(fetcher).toHaveBeenCalled();
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("generates an AI photo using the complete instruction, without stock photos",async()=>{
  vi.mocked(generateRecipeImage).mockResolvedValue({success:true,imageUrl:"data:image/png;base64,dGVzdA==",provider:"test",promptUsed:"test"});
  const fetcher=vi.fn();vi.stubGlobal("fetch",fetcher);
  const result=await resolveStepVisuals({...input,mode:"photos"});
  expect(generateRecipeImage).toHaveBeenCalledWith(expect.objectContaining({type:"STEP_REFERENCE",promptText:expect.stringContaining(input.stepText)}));
  expect(result[0].type).toBe("photo");expect(fetcher).not.toHaveBeenCalled();
});
it("generates when the catalogue is down and deduplicates concurrent requests",async()=>{
  vi.stubGlobal("fetch",vi.fn(async()=>new Response("",{status:503})));
  vi.mocked(generateRecipeImage).mockResolvedValue({success:true,imageUrl:"data:image/png;base64,dGVzdA==",provider:"test",promptUsed:"test"});
  const request={...input,query:"colador"};
  const [a,b]=await Promise.all([resolveStepVisuals(request),resolveStepVisuals(request)]);
  expect(a).toEqual(b);expect(generateRecipeImage).toHaveBeenCalledTimes(1);
});
it("does not turn AI failures into cached text-only successes",async()=>{
  vi.stubGlobal("fetch", vi.fn(async () => new Response("[]")));
  vi.stubEnv("ARASAAC_ENABLED","false");
  vi.mocked(generateRecipeImage).mockRejectedValueOnce(new Error("unavailable"))
    .mockResolvedValueOnce({success:true,imageUrl:"data:image/png;base64,dGVzdA==",provider:"test",promptUsed:"test"});
  const request={...input,query:"retry-concept"};
  await expect(resolveStepVisuals(request)).rejects.toThrow("unavailable");
  expect((await resolveStepVisuals(request))[0].url).toMatch(/^data:image/);
  expect(generateRecipeImage).toHaveBeenCalledTimes(2);
});
it("generates a reference for instructions without recognized concepts",async()=>{
  vi.stubGlobal("fetch", vi.fn(async () => new Response("[]")));
  vi.stubEnv("ARASAAC_ENABLED","false");
  vi.mocked(generateRecipeImage).mockResolvedValue({success:true,imageUrl:"data:image/png;base64,dGVzdA==",provider:"test",promptUsed:"test"});
  const result=await resolveStepVisuals({...input,stepText:"Deja reposar durante diez minutos",ingredients:[]});
  expect(result).toHaveLength(1);expect(result[0].altText).toContain("reposar");
});
it("splits parenthetical alternatives and excludes grammatical words", () => {
  expect(pictogramSearchTerms("mantequilla (o grasa)")).toEqual(["mantequilla o grasa", "mantequilla", "grasa"]);
  expect(pictogramSearchTerms("aceite de oliva")).toEqual(["aceite de oliva", "aceite", "aceite de oliva virgen extra"]);
});
it("keeps culinary synonyms ahead of safe generalizations", () => {
  const terms = pictogramSearchTerms("polvo para hornear");
  expect(terms.indexOf("levadura quimica")).toBeLessThan(terms.indexOf("levadura"));
  expect(terms).not.toContain("polvo");
  expect(terms).not.toContain("hornear");
  expect(pictogramSearchTerms("ingrediente desconocido compuesto")).toEqual(["ingrediente desconocido compuesto"]);
});
it("rejects dust from the full query and prefers a culinary synonym over yeast", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const query = decodeURIComponent(url.split("/").at(-1)!);
    const keyword = query === "levadura quimica" ? "levadura química" : query === "levadura" ? "levadura" : "polvo";
    return new Response(JSON.stringify([{ _id: keyword === "levadura química" ? 301 : 302, keywords: [{ keyword }] }]));
  }));
  const result = await resolveStepVisuals({ ...input, query: "polvo para hornear" });
  expect(result[0].url).toContain("/301/");
  expect(result[0].altText).toBe("polvo para hornear");
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("uses yeast only when no specific baking-powder synonym exists", async () => {
  const fetcher = vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("/levadura")
    ? [{ _id: 303, keywords: [{ keyword: "levadura" }] }]
    : [{ _id: 304, keywords: [{ keyword: "polvo" }] }])));
  vi.stubGlobal("fetch", fetcher);
  const result = await resolveStepVisuals({ ...input, query: "polvos para hornear" });
  expect(result[0].url).toContain("/303/");
  expect(fetcher.mock.calls.some(([url]) => url.endsWith("/polvo"))).toBe(false);
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("generates the original compound instead of choosing an unrelated fragment", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([{ _id: 305, keywords: [{ keyword: "polvo" }] }]))));
  vi.mocked(generateRecipeImage).mockResolvedValue({ success: true, imageUrl: "data:image/png;base64,dGVzdA==", provider: "test", promptUsed: "test" });
  await resolveStepVisuals({ ...input, query: "polvo de hornear" });
  expect(generateRecipeImage).toHaveBeenCalledWith(expect.objectContaining({ promptText: expect.stringContaining("polvo de hornear") }));
});
it("prefers butter over the alternative even if the catalogue returns fat first", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([
    { _id: 2, keywords: [{ keyword: "grasa" }], categories: ["food"] },
    { _id: 3, keywords: [{ keyword: "mantequilla" }] },
  ]))));
  const result = await resolveStepVisuals({ ...input, query: "mantequilla (o grasa)" });
  expect(result[0].url).toContain("/3/");
  expect(result).toHaveLength(1);
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("searches useful words when the full compound label returns no results", async () => {
  const fetcher = vi.fn(async (url: string) => new Response(JSON.stringify(url.endsWith("mantequilla")
    ? [{ _id: 4, keywords: [{ keyword: "mantequilla" }] }] : []), { status: url.endsWith("mantequilla") ? 200 : 404 }));
  vi.stubGlobal("fetch", fetcher);
  const result = await resolveStepVisuals(visualRequestSchema.parse({ command: '[API_IMAGE: {"query":"mantequilla o grasa","type":"pictogram"}]' }));
  expect(result[0].url).toContain("/4/");
  expect(result[0].altText).toBe("mantequilla o grasa");
  expect(fetcher.mock.calls.some(([url]) => url.endsWith("/mantequilla"))).toBe(true);
  expect(fetcher.mock.calls.some(([url]) => url.endsWith("/o"))).toBe(false);
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("keeps exact compound matches ahead of partial ones", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([
    { _id: 5, keywords: [{ keyword: "aceite" }], categories: ["food"] },
    { _id: 6, keywords: [{ keyword: "aceite de oliva" }] },
  ]))));
  expect((await resolveStepVisuals({ ...input, query: "aceite de oliva" }))[0].url).toContain("/6/");
});
it("matches accented plural terms", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([{ _id: 7, keywords: [{ keyword: "limón" }] }]))));
  expect((await resolveStepVisuals({ ...input, query: "Limones frescos" }))[0].url).toContain("/7/");
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("does not match unrelated substrings or unsafe catalogue results", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([
    { _id: 8, keywords: [{ keyword: "salsa" }] },
    { _id: 9, keywords: [{ keyword: "sal" }], violence: true },
  ]))));
  vi.mocked(generateRecipeImage).mockResolvedValue({ success: true, imageUrl: "data:image/png;base64,dGVzdA==", provider: "test", promptUsed: "test" });
  expect((await resolveStepVisuals({ ...input, query: "sal fina" }))[0].id).toContain("generated");
});

it("keeps compound ingredients intact in cooking steps", () => {
  expect(extractStepConcepts({ ...input, stepText: "Mezcla harina de trigo y polvo de hornear.",
    ingredients: ["100 g harina de trigo", "polvo de hornear"] }))
    .toEqual(["mezclar", "harina de trigo", "polvo de hornear"]);
});

it.each([
  ["harina de trigo", "harina"],
  ["tableta de chocolate", "chocolate"],
])("generalizes %s only after an unsuccessful exact lookup", async (query, generalization) => {
  const fetcher = vi.fn(async (url: string) => new Response(JSON.stringify([
    { _id: 801, keywords: [{ keyword: generalization }] },
  ])));
  vi.stubGlobal("fetch", fetcher);
  const result = await resolveStepVisuals({ ...input, query });
  expect(fetcher.mock.calls.map(([url]) => decodeURIComponent(url.split("/").at(-1)!)))
    .toEqual([query, generalization]);
  expect(result[0]).toMatchObject({ altText: query, url: "https://static.arasaac.org/pictograms/801/801_500.png" });
  expect(generateRecipeImage).not.toHaveBeenCalled();
});

it("uses an exact flour match without looking up its generalization", async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify([
    { _id: 802, keywords: [{ keyword: "harina" }] },
    { _id: 803, keywords: [{ keyword: "harina de arroz" }] },
  ])));
  vi.stubGlobal("fetch", fetcher);
  expect((await resolveStepVisuals({ ...input, query: "harina de arroz" }))[0].url).toContain("/803/");
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(generateRecipeImage).not.toHaveBeenCalled();
});

it("prioritizes a valid generalization over a synonym", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const query = decodeURIComponent(url.split("/").at(-1)!);
    return new Response(JSON.stringify(query === "azucar" || query === "azucar glass"
      ? [{ _id: query === "azucar" ? 804 : 805, keywords: [{ keyword: query }] }] : []));
  }));
  expect((await resolveStepVisuals({ ...input, query: "azucar glas" }))[0].url).toContain("/804/");
  expect(generateRecipeImage).not.toHaveBeenCalled();
});

it("generates a recognizable sachet for claraval only after the catalogue misses", async () => {
  const fetcher = vi.fn(async () => new Response("[]", { status: 404 }));
  vi.stubGlobal("fetch", fetcher);
  vi.mocked(generateRecipeImage).mockImplementation(async ({ promptText }) => {
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(promptText).toContain("claraval");
    expect(promptText).toContain("un sobre sencillo y cerrado");
    return { success: true, imageUrl: "data:image/png;base64,c2FjaGV0", provider: "test", promptUsed: promptText };
  });
  expect((await resolveStepVisuals({ ...input, query: "claraval" }))[0])
    .toMatchObject({ altText: "claraval", type: "pictogram", url: "data:image/png;base64,c2FjaGV0" });
});
