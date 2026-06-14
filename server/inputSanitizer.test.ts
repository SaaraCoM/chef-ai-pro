import { describe, expect, it } from "vitest";
import {
  sanitizeCoupon,
  sanitizeEmail,
  sanitizeHttpUrl,
  sanitizeText,
  sanitizeTextArray,
  sanitizeToken,
} from "./inputSanitizer";

describe("server input sanitizer", () => {
  it("normalizes text, strips html and removes control characters", () => {
    expect(sanitizeText("  <b>Paella</b>\u0000\ncon   pollo  ", 80)).toBe("Paella con pollo");
  });

  it("deduplicates and limits text arrays", () => {
    expect(sanitizeTextArray(["Pollo", " pollo ", "<i>Arroz</i>", "Tomate"], 2)).toEqual(["Pollo", "Arroz"]);
  });

  it("accepts valid email and rejects invalid email", () => {
    expect(sanitizeEmail(" SARA@example.COM ")).toBe("sara@example.com");
    expect(sanitizeEmail("no-es-email")).toBe("");
  });

  it("keeps only safe token characters", () => {
    expect(sanitizeToken("abc.DEF_123:-<>")).toBe("abc.DEF_123:-");
  });

  it("normalizes coupon codes", () => {
    expect(sanitizeCoupon(" promo-10! ")).toBe("PROMO-10");
  });

  it("rejects private or credentialed urls", () => {
    expect(sanitizeHttpUrl("https://example.com/receta")).toBe("https://example.com/receta");
    expect(sanitizeHttpUrl("http://127.0.0.1/admin")).toBe("");
    expect(sanitizeHttpUrl("https://user:pass@example.com")).toBe("");
  });
});
