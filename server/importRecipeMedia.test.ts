import { describe, expect, it } from "vitest";
import { isLikelyVideoUrl, parseImageDataUrl, parsePdfDataUrl, youtubeIdFromUrl } from "../api/import-recipe";

describe("import recipe media validation", () => {
  it("accepts a small base64 PDF and preserves its MIME type", () => {
    expect(parsePdfDataUrl("data:application/pdf;base64,JVBERi0xLjQ=")).toEqual({
      mimeType: "application/pdf",
      data: "JVBERi0xLjQ=",
    });
  });

  it("accepts PDF MIME parameters and whitespace in base64", () => {
    expect(parsePdfDataUrl("data:application/pdf;charset=binary;base64,JVBERi0xLjQ=\n")).toEqual({
      mimeType: "application/pdf",
      data: "JVBERi0xLjQ=",
    });
  });

  it("accepts supported image data URLs and rejects malformed base64", () => {
    expect(parseImageDataUrl("data:image/jpeg;base64,/9j/4AAQSkZJRg==")?.mimeType).toBe("image/jpeg");
    expect(parseImageDataUrl("data:image/png;base64,not-base64")).toBeNull();
  });

  it.each([
    "data:text/plain;base64,SG9sYQ==",
    "data:application/pdf,not-base64",
    "data:application/pdf;base64,SG9sYQ==",
    "",
    null,
  ])("rejects an invalid PDF payload", (value) => {
    expect(parsePdfDataUrl(value)).toBeNull();
  });

  it("rejects a PDF above the serverless payload limit", () => {
    expect(parsePdfDataUrl(`data:application/pdf;base64,${"A".repeat(4_200_001)}`)).toBeNull();
  });

  it("extracts YouTube IDs from watch, short and shorts links", () => {
    expect(youtubeIdFromUrl("https://www.youtube.com/watch?v=abc123")).toBe("abc123");
    expect(youtubeIdFromUrl("https://youtu.be/abc123")).toBe("abc123");
    expect(youtubeIdFromUrl("https://www.youtube.com/shorts/abc123")).toBe("abc123");
  });

  it("recognizes supported video hosts without accepting lookalikes", () => {
    expect(isLikelyVideoUrl("https://www.facebook.com/watch/?v=123")).toBe(true);
    expect(isLikelyVideoUrl("https://fb.watch/abc/")).toBe(true);
    expect(isLikelyVideoUrl("https://instagram.com/reel/abc123/")).toBe(true);
    expect(isLikelyVideoUrl("https://facebook.com.evil.example/video")).toBe(false);
  });
});
