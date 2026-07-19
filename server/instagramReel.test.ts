import { afterEach, describe, expect, it } from "vitest";
import { MetaOEmbedInstagramProvider, parseInstagramReelUrl } from "./instagramReel";

describe("parseInstagramReelUrl", () => {
  it("canonicalizes supported public Reel URLs", () => {
    expect(parseInstagramReelUrl("https://instagram.com/reels/AbC_123-x/?utm_source=test")).toEqual({
      originalUrl: "https://instagram.com/reels/AbC_123-x/?utm_source=test",
      canonicalUrl: "https://www.instagram.com/reel/AbC_123-x/",
      externalId: "AbC_123-x",
    });
  });

  it.each([
    "http://www.instagram.com/reel/AbCd123/",
    "https://instagram.com.evil.example/reel/AbCd123/",
    "https://127.0.0.1/reel/AbCd123/",
    "https://www.instagram.com/p/AbCd123/",
    "https://user:pass@www.instagram.com/reel/AbCd123/",
    "file:///etc/passwd",
  ])("rejects non-allowlisted or SSRF-shaped URLs: %s", (url) => {
    expect(() => parseInstagramReelUrl(url)).toThrow();
  });

  it("reports an unconfigured authorized provider without fetching the Reel", async () => {
    const previous = process.env.INSTAGRAM_OEMBED_ACCESS_TOKEN;
    delete process.env.INSTAGRAM_OEMBED_ACCESS_TOKEN;
    try {
      await expect(new MetaOEmbedInstagramProvider().read(parseInstagramReelUrl("https://www.instagram.com/reel/AbCd123/")))
        .rejects.toMatchObject({ code: "instagram_provider_unconfigured", httpStatus: 503 });
    } finally {
      if (previous === undefined) delete process.env.INSTAGRAM_OEMBED_ACCESS_TOKEN;
      else process.env.INSTAGRAM_OEMBED_ACCESS_TOKEN = previous;
    }
  });
});

afterEach(() => {
  delete process.env.INSTAGRAM_GRAPH_API_VERSION;
});

