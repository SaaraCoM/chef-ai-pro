import { afterEach, describe, expect, it, vi } from "vitest";
import { recipeSchema } from "../models/recipe";
import { buildVideoScenes, renderRecipeVideo, videoMimeType, wrapVideoText } from "./recipeVideoService";

const recipe = recipeSchema.parse({ title: "Tomate", summary: {}, steps: [{ instruction: "Corta el tomate." }], keyPoints: {} });
afterEach(() => vi.unstubAllGlobals());

describe("illustrated recipe video", () => {
  it("keeps all words across pages for long instructions", () => {
    const instruction = Array.from({ length: 400 }, (_, i) => `palabra${i}`).join(" ");
    const scenes = buildVideoScenes({ ...recipe, steps: [{ ...recipe.steps[0], instruction }] }, text => text.length * 14);
    expect(scenes.length).toBeGreaterThan(1);
    expect(scenes.flatMap(scene => scene.lines).join(" ")).toBe(instruction);
    expect(scenes.every(scene => scene.lines.length <= 8 && scene.durationMs >= 6000)).toBe(true);
  });
  it("wraps a long unbroken word without losing characters", () => {
    const text = "calabacin".repeat(30);
    const lines = wrapVideoText(text, value => value.length, 20);
    expect(lines.join("")).toBe(text);
    expect(lines.every(line => line.length <= 20)).toBe(true);
  });
  it("keeps step order and ignores empty instructions", () => {
    const scenes = buildVideoScenes({ ...recipe, steps: [recipe.steps[0], { ...recipe.steps[0], instruction: "", text: "" }, { ...recipe.steps[0], instruction: "Sirve." }] }, text => text.length);
    expect(scenes.map(scene => scene.stepIndex)).toEqual([0, 2]);
  });
  it("detects unsupported browsers without contacting an image provider", () => {
    vi.stubGlobal("MediaRecorder", undefined);
    expect(videoMimeType()).toBeNull();
  });
  it("selects MP4 when WebM is unavailable", () => {
    vi.stubGlobal("MediaRecorder", { isTypeSupported: (type: string) => type === "video/mp4" });
    vi.stubGlobal("HTMLCanvasElement", { prototype: { captureStream: vi.fn() } });
    expect(videoMimeType()).toBe("video/mp4");
  });
  it("honors cancellation before preparing frames", async () => {
    const controller = new AbortController(); controller.abort();
    await expect(renderRecipeVideo(recipe, [], controller.signal, vi.fn())).rejects.toMatchObject({ name: "AbortError" });
  });
  it("rejects an incomplete image set before starting a recording", async () => {
    vi.stubGlobal("MediaRecorder", { isTypeSupported: () => true });
    vi.stubGlobal("HTMLCanvasElement", { prototype: { captureStream: vi.fn() } });
    await expect(renderRecipeVideo(recipe, [], new AbortController().signal, vi.fn())).rejects.toThrow("una imagen para cada paso");
  });
});
