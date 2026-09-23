/// <reference types="node" />
// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const worker = readFileSync("public/sw.js", "utf8");
const config = JSON.parse(readFileSync("vercel.json", "utf8"));

function setupWorker() {
  const handlers: Record<string, (event: unknown) => void> = {};
  const match = vi.fn().mockResolvedValue(undefined);
  const caches = {
    open: vi.fn().mockResolvedValue({ match }),
    keys: vi.fn().mockResolvedValue(["notcooked-shell-v3", "notcooked-shell-v4", "other-cache"]),
    delete: vi.fn().mockResolvedValue(true),
  };
  const fetch = vi.fn().mockRejectedValue(new TypeError("offline"));
  runInNewContext(worker, {
    self: {
      location: { origin: "https://notcooked.test" },
      addEventListener: (name: string, handler: (event: unknown) => void) => { handlers[name] = handler; },
      clients: { claim: vi.fn() },
    },
    caches, fetch, URL, Response,
  });
  function request(path: string, mode = "cors", method = "GET") {
    const respondWith = vi.fn();
    handlers.fetch({ request: { url: new URL(path, "https://notcooked.test").href, mode, method }, respondWith });
    return respondWith;
  }
  return { handlers, match, caches, fetch, request };
}

describe("service worker delivery", () => {
  it("never substitutes HTML for a missing JavaScript module", async () => {
    const { request, match } = setupWorker();
    match.mockImplementation((key) => Promise.resolve(key === "/" ? new Response("<html/>") : undefined));
    const response = await request("/assets/old-page.js").mock.calls[0][0];
    expect(response.type).toBe("error");
    expect(match).not.toHaveBeenCalledWith("/");
  });

  it("preserves the offline document fallback", async () => {
    const { request, match } = setupWorker();
    match.mockImplementation((key) => Promise.resolve(key === "/" ? new Response("offline shell") : undefined));
    const response = await request("/saved", "navigate").mock.calls[0][0];
    expect(await response.text()).toBe("offline shell");
  });

  it.each(["/api/context", "/api", "https://external.test/script.js"])("does not intercept %s", (path) => {
    expect(setupWorker().request(path)).not.toHaveBeenCalled();
  });

  it("does not intercept mutations", () => {
    expect(setupWorker().request("/saved", "cors", "POST")).not.toHaveBeenCalled();
  });

  it("passes through HTTP errors and successful network responses", async () => {
    const { request, fetch } = setupWorker();
    const missing = new Response("Not found", { status: 404 });
    fetch.mockResolvedValueOnce(missing);
    expect(await request("/assets/missing.js").mock.calls[0][0]).toBe(missing);
    const script = new Response("export default 1", { headers: { "Content-Type": "text/javascript" } });
    fetch.mockResolvedValueOnce(script);
    expect(await request("/assets/page.js").mock.calls[0][0]).toBe(script);
  });

  it("removes only obsolete NotCooked shell caches", async () => {
    const { handlers, caches } = setupWorker();
    const waitUntil = vi.fn();
    handlers.activate({ waitUntil });
    await waitUntil.mock.calls[0][0];
    expect(caches.delete.mock.calls).toEqual([["notcooked-shell-v3"]]);
  });
});

describe("SPA hosting rules", () => {
  const fallback = new RegExp(`^${config.rewrites.find((rule: { destination: string }) => rule.destination === "/index.html").source}$`);
  it.each(["/", "/saved", "/recipe/123", "/guias/cena", "/unknown-route"])("serves the app at %s without storing old HTML", (path) => {
    expect(fallback.test(path)).toBe(true);
    expect(config.headers.some((rule: { source: string; headers: { key: string; value: string }[] }) =>
      new RegExp(`^${rule.source}$`).test(path) && rule.headers.some((header) => header.key === "Cache-Control" && header.value.includes("no-store")),
    )).toBe(true);
  });
  it.each(["/assets/old-page.js", "/assets", "/api/context", "/api", "/sw.js", "/missing.png"])("does not rewrite %s to HTML", (path) => {
    expect(fallback.test(path)).toBe(false);
  });
});
