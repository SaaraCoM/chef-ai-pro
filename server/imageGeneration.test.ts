// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { generateImage } from "ai";
import { generateRecipeImage } from "../lib/image-service";
vi.mock("ai", () => ({ generateImage: vi.fn(), createGateway: () => ({ imageModel: (model: string) => model }), gateway: { imageModel: (model: string) => model } }));
afterEach(() => { vi.resetAllMocks(); vi.unstubAllEnvs(); });
it("uses catalogue models and returns the image bytes", async () => {
  vi.stubEnv("AI_GATEWAY_API_KEY", "test");
  vi.stubEnv("AI_GATEWAY_IMAGE_MODEL", "");
  vi.mocked(generateImage).mockResolvedValue({ image: { base64: "dGVzdA==", mediaType: "image/png" } } as never);
  const result = await generateRecipeImage({ type: "STEP_REFERENCE", promptText: "Corta tomate" });
  expect(result.imageUrl).toBe("data:image/png;base64,dGVzdA==");
  expect(generateImage).toHaveBeenCalledWith(expect.objectContaining({ model: "recraft/recraft-v4.1-utility", maxRetries: 0 }));
});
it("falls back when the configured model fails", async () => {
  vi.stubEnv("AI_GATEWAY_API_KEY", "test");
  vi.stubEnv("AI_GATEWAY_IMAGE_MODEL", "invalid/model");
  vi.stubEnv("AI_GATEWAY_FALLBACK_IMAGE_MODEL", "");
  vi.mocked(generateImage).mockRejectedValueOnce(new Error("Unknown model"))
    .mockResolvedValueOnce({ image: { base64: "dGVzdA==", mediaType: "image/png" } } as never);
  expect((await generateRecipeImage({ type: "COVER", promptText: "Arroz" })).provider).toContain("bfl/flux-2-klein-4b");
});
