// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import handler from "../api/generate-recipe-image";
import { generateRecipeImage } from "../lib/image-service";
import { assertUserRateLimit } from "./rateLimit";
import { ImageProviderError } from "./imageProviderError";
vi.mock("./cors.js", () => ({ guardCors: () => true }));
vi.mock("./supabaseEnv.js", () => ({ getSupabaseUrl: () => "https://example.supabase.co", getSupabasePublicKey: () => "public" }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: { id: "free-user" } }, error: null }) } }) }));
vi.mock("../lib/image-service.js", () => ({ generateRecipeImage: vi.fn() }));
vi.mock("./rateLimit.js", () => ({ assertUserRateLimit: vi.fn(), retryAfterForRateLimit: () => null, sourceForRateLimit: () => null, statusForRateLimit: () => null }));
afterEach(() => vi.resetAllMocks());
async function request(body: unknown, authorization = "Bearer test") {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
  await handler({ method: "POST", headers: { authorization }, body }, res);
  return res;
}
it("requires authentication", async () => {
  const res = await request({ prompt: "Tomate" }, "");
  expect(res.status).toHaveBeenCalledWith(401);
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("generates for an authenticated free user and applies the limiter", async () => {
  vi.mocked(generateRecipeImage).mockResolvedValue({ success: true, imageUrl: "data:image/png;base64,dGVzdA==", provider: "test", promptUsed: "Tomate" });
  const res = await request({ prompt: "Tomate", type: "STEP_REFERENCE" });
  expect(res.status).toHaveBeenCalledWith(200);
  expect(assertUserRateLimit).toHaveBeenCalledWith("free-user", "api:generate-recipe-image");
});
it("rejects unbounded generation parameters", async () => {
  const res = await request({ prompt: "Tomate", parameters: { width: 99999 } });
  expect(res.status).toHaveBeenCalledWith(400);
  expect(generateRecipeImage).not.toHaveBeenCalled();
});
it("reports provider authentication as configuration failure, without exposing internals", async () => {
  vi.mocked(generateRecipeImage).mockRejectedValue(new Error("IMAGE_PROVIDER_NOT_CONFIGURED"));
  const res = await request({ prompt: "Tomate" });
  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.objectContaining({ code: "IMAGE_PROVIDER_NOT_CONFIGURED" }) }));
  expect(JSON.stringify(res.json.mock.calls)).not.toContain("private details");
});
it.each(["IMAGE_PROVIDER_AUTH", "IMAGE_PROVIDER_CREDITS"])("preserves diagnostic code %s and disables retries", async code => {
  vi.mocked(generateRecipeImage).mockRejectedValue(new ImageProviderError(code, 503, false, "Revisa la configuración."));
  const res = await request({ prompt: "Tomate" });
  expect(res.status).toHaveBeenCalledWith(503);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.objectContaining({ code, retryable: false, source: "ai_provider" }) }));
});
