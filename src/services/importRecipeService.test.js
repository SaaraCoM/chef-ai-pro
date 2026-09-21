import { describe, expect, it } from "vitest";
import { shouldUseDirectImportApi } from "./importRecipeService";

describe("shouldUseDirectImportApi", () => {
  it.each([
    "https://www.youtube.com/watch?v=abc123",
    "https://youtu.be/abc123",
    "https://www.instagram.com/reel/ABC123/",
    "https://www.facebook.com/watch/?v=123",
    "https://fb.watch/abc123/",
  ])("routes supported public video URLs through the specialized API: %s", (url) => {
    expect(shouldUseDirectImportApi({ url })).toBe(true);
  });

  it("routes PDF documents through the specialized API", () => {
    expect(shouldUseDirectImportApi({
      documentDataUrl: "data:application/pdf;base64,JVBERi0xLjQ=",
    })).toBe(true);
  });

  it("keeps regular web pages and text on the existing Edge flow", () => {
    expect(shouldUseDirectImportApi({ url: "https://recipes.example.com/pasta" })).toBe(false);
    expect(shouldUseDirectImportApi({ text: "Pasta with lemon" })).toBe(false);
  });

  it("does not trust lookalike hosts", () => {
    expect(shouldUseDirectImportApi({ url: "https://youtube.com.evil.example/watch?v=abc" })).toBe(false);
    expect(shouldUseDirectImportApi({ url: "not a url" })).toBe(false);
  });
});
