import { beforeEach, describe, expect, it, vi } from "vitest";
import { recipeImageStorageService } from "./recipeImageStorageService";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  upload: vi.fn(),
  createSignedUrl: vi.fn(),
  fetch: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: mocks.getSession },
    storage: { from: mocks.from },
  },
}));

beforeEach(() => {
  vi.resetAllMocks();
  globalThis.fetch = mocks.fetch as typeof fetch;
  mocks.from.mockReturnValue({
    upload: mocks.upload,
    createSignedUrl: mocks.createSignedUrl,
  });
});

describe("recipeImageStorageService", () => {
  it("persists remote cover images into the authenticated user's storage folder", async () => {
    const remoteUrl = "https://example.com/generated-cover.png";
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "user-123" } } } });
    mocks.fetch.mockResolvedValue(new Response(new Blob(["binary"], { type: "text/plain" }), { status: 200 }));
    mocks.upload.mockResolvedValue({ error: null });
    mocks.createSignedUrl.mockResolvedValue({
      data: { signedUrl: "https://signed.example/user-123/generated-cover.png" },
      error: null,
    });

    await expect(recipeImageStorageService.persist(remoteUrl)).resolves.toBe("https://signed.example/user-123/generated-cover.png");

    expect(mocks.getSession).toHaveBeenCalledTimes(1);
    expect(mocks.fetch).toHaveBeenCalledWith(remoteUrl);
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^user-123\/user-123\/.+\.png$/),
      expect.any(Blob),
      expect.objectContaining({ contentType: "image/png" }),
    );
  });

  it("throws when the image cannot be stored in the authenticated user's bucket", async () => {
    const dataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAF";
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "user-123" } } } });
    mocks.upload.mockResolvedValue({ error: { message: "RLS denied" } });

    await expect(recipeImageStorageService.persist(dataUrl)).rejects.toThrow(/guardar la imagen de la portada/i);
  });
});
