import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
    functions: {
      invoke: vi.fn(),
    },
  },
}));

import { recipeSchema } from "@/models/recipe";
import { pdfService } from "@/services/pdfService";
import { importRecipeService } from "@/services/importRecipeService";
import { recipeAdjustService } from "@/services/recipeAdjustService";
import { buildTimerAlertCopy, makeNotificationId } from "@/services/timerAlertService";
import type { ShoppingListWithItems } from "@/services/shoppingListService";

const baseRecipe = {
  title: "Pasta al limón",
  summary: { whatItIs: "Pasta cremosa con limón", difficulty: "Fácil", estimatedTimeMinutes: 20 },
  assumptions: [],
  kcal: 520,
  servings: 2,
  ingredients: [{ name: "Espaguetis", quantity: 200, unit: "g", substitutions: [] }],
  tools: [{ name: "Olla", alternative: "" }],
  steps: [{ text: "Cuece la pasta.", timerSeconds: 480, visualCue: "Al dente", stepIngredients: ["Espaguetis"] }],
  keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
  variations: [],
};

describe("recipeSchema favorites support", () => {
  it("accepts isFavorite true, false, and omitted for backward compatibility", () => {
    expect(recipeSchema.parse({ ...baseRecipe, isFavorite: true }).isFavorite).toBe(true);
    expect(recipeSchema.parse({ ...baseRecipe, isFavorite: false }).isFavorite).toBe(false);
    expect(recipeSchema.parse(baseRecipe).isFavorite).toBeUndefined();
  });
});

describe("pdfService shopping list export", () => {
  const sampleList: ShoppingListWithItems = {
    list: {
      id: "list-1",
      userId: "user-1",
      title: "Compra semanal",
      sourceType: "manual",
      sourceId: null,
      weekStart: null,
      createdAt: "2026-12-29T00:00:00Z",
      updatedAt: "2026-12-29T00:00:00Z",
    },
    items: [
      {
        id: "item-1",
        listId: "list-1",
        name: "Tomates",
        quantity: 4,
        unit: "ud",
        category: "Verduras y frutas",
        checked: false,
        recipeIds: [],
        notes: "",
        sortOrder: 0,
      },
      {
        id: "item-2",
        listId: "list-1",
        name: "Arroz",
        quantity: 500,
        unit: "g",
        category: "Cereales, pasta y arroz",
        checked: true,
        recipeIds: [],
        notes: "",
        sortOrder: 1,
      },
    ],
  };

  it("builds a valid PDF blob for a populated shopping list", () => {
    const blob = pdfService.buildShoppingListBlob(sampleList);
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(500);
  });

  it("builds a valid PDF blob when hideChecked is true or list is empty", () => {
    const filtered = pdfService.buildShoppingListBlob(sampleList, { hideChecked: true });
    expect(filtered.size).toBeGreaterThan(500);

    const empty = pdfService.buildShoppingListBlob({ ...sampleList, items: [] });
    expect(empty.size).toBeGreaterThan(500);
  });
});

describe("importRecipeService local JSON parsing", () => {
  it("parses valid exported recipe JSON without hitting the network", async () => {
    const parsed = await importRecipeService.parse({ text: JSON.stringify(baseRecipe) });
    expect(parsed.title).toBe("Pasta al limón");
    expect(parsed.servings).toBe(2);
    expect(parsed.ingredients).toHaveLength(1);
  });
});

describe("recipeAdjustService input validation", () => {
  it("rejects empty adjustment messages before network calls", async () => {
    const recipe = recipeSchema.parse(baseRecipe);
    await expect(recipeAdjustService.adjust(recipe, "   ", [])).rejects.toThrow();
  });
});

describe("timerAlertService notification and speech copy", () => {
  it("includes step number, recipe title and step description in notification and voice copy", () => {
    const copy = buildTimerAlertCopy({
      stepNumber: 3,
      stepLabel: "Cuece la pasta al dente con una pizca de sal.",
      recipeTitle: "Pasta al limón",
    });
    expect(copy.title).toContain("Paso 3");
    expect(copy.body).toContain("Pasta al limón");
    expect(copy.body).toContain("paso 3");
    expect(copy.spoken).toContain("paso 3");
    expect(copy.spoken).toContain("Cuece la pasta");
  });

  it("produces deterministic positive 32-bit notification ids", () => {
    const id1 = makeNotificationId("receta-paso-2-300");
    const id2 = makeNotificationId("receta-paso-2-300");
    expect(id1).toBe(id2);
    expect(id1).toBeGreaterThan(0);
    expect(id1).toBeLessThanOrEqual(2_000_000_001);
  });
});
