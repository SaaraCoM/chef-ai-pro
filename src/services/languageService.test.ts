import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageService } from "./languageService";

beforeEach(() => { localStorage.clear(); vi.stubGlobal("AbortSignal", { timeout: () => new AbortController().signal }); });
afterEach(() => vi.unstubAllGlobals());
describe("visitor language", () => {
  it("applies Spain without persisting an inferred preference", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ language: "es" }) }));
    const service = new LanguageService();
    await service.initializeVisitorLanguage(() => true);
    expect(service.getLanguage()).toBe("es");
    expect(document.documentElement.lang).toBe("es");
    expect(localStorage.getItem("notcooked-language")).toBeNull();
  });
  it("does not replace a manual choice while geolocation is pending", async () => {
    let resolve!: (value: unknown) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise((r) => { resolve = r; })));
    const service = new LanguageService();
    const initializing = service.initializeVisitorLanguage(() => true);
    service.setLanguage("en");
    resolve({ ok: true, json: async () => ({ language: "es" }) });
    await initializing;
    expect(service.getLanguage()).toBe("en");
    expect(localStorage.getItem("notcooked-language")).toBe("en");
  });
  it("does not apply an obsolete visitor lookup after sign in", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ language: "es" }) }));
    const service = new LanguageService();
    await service.initializeVisitorLanguage(() => false);
    expect(service.getLanguage()).toBe("en");
  });
  it("keeps a saved preference and does not call geolocation", async () => {
    localStorage.setItem("notcooked-language", "fr");
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    const service = new LanguageService();
    await service.initializeVisitorLanguage(() => true);
    expect(service.getLanguage()).toBe("fr");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("continues in English on network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const service = new LanguageService();
    await service.initializeVisitorLanguage(() => true);
    expect(service.getLanguage()).toBe("en");
  });
});
