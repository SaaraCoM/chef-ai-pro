import { describe, expect, it } from "vitest";
import { resolveConsolidatedApiOperation } from "./hobbyRouter";

describe("resolveConsolidatedApiOperation", () => {
  it("routes the two consolidated Hobby operations", () => {
    expect(resolveConsolidatedApiOperation("analyze-fridge")).toBe("analyze-fridge");
    expect(resolveConsolidatedApiOperation("instagram-reel")).toBe("instagram-reel");
  });

  it("supports the array query representation used by Vercel", () => {
    expect(resolveConsolidatedApiOperation(["analyze-fridge"])).toBe("analyze-fridge");
  });

  it.each([undefined, null, "", "unknown", ["unknown"]])(
    "falls back safely to the normal recipe importer for %s",
    (value) => {
      expect(resolveConsolidatedApiOperation(value)).toBe("import-recipe");
    },
  );
});
