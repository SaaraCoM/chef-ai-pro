import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface VercelConfig {
  functions?: Record<string, unknown>;
  rewrites?: Array<{ source?: string; destination?: string }>;
}

const root = process.cwd();
const config = JSON.parse(readFileSync(resolve(root, "vercel.json"), "utf8")) as VercelConfig;
const functionFiles = readdirSync(resolve(root, "api")).filter((name) => name.endsWith(".ts"));

describe("Vercel Hobby configuration", () => {
  it("stays below the 12-function deployment limit", () => {
    expect(functionFiles).toHaveLength(11);
    expect(functionFiles.length).toBeLessThanOrEqual(12);
  });

  it("preserves the public URLs of consolidated features", () => {
    expect(config.rewrites).toEqual(expect.arrayContaining([
      {
        source: "/api/analyze-fridge",
        destination: "/api/import-recipe?operation=analyze-fridge",
      },
      {
        source: "/api/import-instagram-reel",
        destination: "/api/import-recipe?operation=instagram-reel",
      },
    ]));
  });

  it("does not configure deleted function entrypoints", () => {
    expect(config.functions).not.toHaveProperty("api/analyze-fridge.ts");
    expect(config.functions).not.toHaveProperty("api/import-instagram-reel.ts");
  });
});
