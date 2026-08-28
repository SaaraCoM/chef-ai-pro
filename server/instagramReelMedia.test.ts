import { describe, expect, it } from "vitest";
import { isAllowedInstagramMediaUrl, videoUrlFromInstagramHtml } from "./instagramReelMedia";

describe("Instagram public video discovery", () => {
  it("extracts a public og:video URL regardless of attribute order", () => {
    const html = `<html><head><meta content="https://scontent.cdninstagram.com/video.mp4?a=1&amp;b=2" property="og:video:secure_url"></head></html>`;
    expect(videoUrlFromInstagramHtml(html)).toBe("https://scontent.cdninstagram.com/video.mp4?a=1&b=2");
  });

  it.each([
    "http://scontent.cdninstagram.com/video.mp4",
    "https://cdninstagram.com.evil.example/video.mp4",
    "https://127.0.0.1/video.mp4",
    "https://user:pass@scontent.cdninstagram.com/video.mp4",
  ])("rejects unsafe media URL %s", (url) => {
    expect(isAllowedInstagramMediaUrl(url)).toBe(false);
  });

  it("allows HTTPS media hosted on Meta CDNs", () => {
    expect(isAllowedInstagramMediaUrl("https://scontent-mad2-1.cdninstagram.com/video.mp4")).toBe(true);
    expect(isAllowedInstagramMediaUrl("https://video.xx.fbcdn.net/reel.mp4")).toBe(true);
  });
});
