import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { expect, test, type Page } from "@playwright/test";

async function signedIn(page: Page, used: number) {
  const env = parse(readFileSync(".env.local"));
  const url = env.VITE_SUPABASE_URL.replace(/\/$/, "");
  const uid = "00000000-0000-4000-8000-000000000321";
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const user = { id: uid, aud: "authenticated", role: "authenticated", email: "recipe-test@example.test", user_metadata: {} };
  const session = { access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: uid, exp, aud: "authenticated" })}.test`, refresh_token: "test", expires_at: exp, expires_in: 3600, token_type: "bearer", user };
  const profile = { id: uid, email: user.email, plan: "premium", is_creator: true, subscription_status: "active",
    preferences: { preferredLanguage: "es", appTutorialCompleted: true, premiumTutorialCompleted: true, tools: [], dietPresets: [], intolerances: [], visualSupport: "pictograms" } };
  await page.route(`${url}/auth/v1/**`, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(route.request().url().includes("token") ? session : user) }));
  await page.route(`${url}/rest/v1/**`, (route) => {
    const request = route.request();
    let data: unknown = [];
    if (request.url().includes("/profiles")) data = request.headers().accept?.includes("object+json") ? profile : [profile];
    if (request.url().includes("/usage_limits") && request.url().includes("recipes_generated_today")) {
      const row = { recipes_generated_today: used, fridge_feature_used: false, date: new Date().toISOString().slice(0, 10) };
      data = request.headers().accept?.includes("object+json") ? row : [row];
    }
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(data), headers: { "content-range": "0-0/0" } });
  });
  await page.addInitScript(({ key, session }) => {
    localStorage.setItem(key, JSON.stringify(session));
    localStorage.setItem("notcooked-language", "es");
  }, { key: `sb-${new URL(url).hostname.split(".")[0]}-auth-token`, session });
}

test("even a legacy Premium creator sees the same cap without a payment offer", async ({ page }) => {
  await signedIn(page, 10);
  let requests = 0;
  await page.route("**/api/generate-recipe", (route) => { requests++; return route.fulfill({ status: 500, body: "unexpected" }); });
  await page.goto("/generate");
  await expect(page.getByText("10 / 10", { exact: true })).toBeVisible();
  await page.locator("#desiredDish").fill("Arroz con tomate");
  await page.getByRole("button", { name: "Generar receta", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("10 recetas al día");
  await expect(page.getByRole("dialog")).not.toContainText("Premium");
  expect(requests).toBe(0);
  await page.getByRole("button", { name: "Entendido" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/recipe-quota-${test.info().project.name}.png`, fullPage: true });
});

test("ingredient API_IMAGE commands render pictograms and recover from missing images", async ({ page }) => {
  await signedIn(page, 1);
  const recipe = {
    title: "Arroz con tomate", summary: { whatItIs: "Arroz sencillo", difficulty: "Fácil", estimatedTimeMinutes: 20 },
    servings: 2, baseServings: 2, kcal: 300, assumptions: [], tools: [], machineInstructions: [], variations: [],
    ingredients: [{ name: "tomate", quantity: 2, baseQuantity: 2, unit: "unidades", substitutions: [], budgetSubstitutions: [] }],
    steps: [{ title: "Cortar", text: "Corta el tomate en dados pequeños.", instruction: "Corta el tomate en dados pequeños.", timeMinutes: 2, timerSeconds: 120, stepIngredients: ["tomate"] }],
    keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
  };
  await page.addInitScript((value) => sessionStorage.setItem("notcooked-current-generated-recipe", JSON.stringify(value)), recipe);
  await page.route("**/api/context?operation=step-visuals", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ command: '[API_IMAGE: {"query":"tomate","type":"pictogram"}]' });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify({ visuals: [{ id: "tomate", type: "pictogram", altText: "tomate", orderIndex: 0,
      url: "https://static.arasaac.org/pictograms/2594/2594_500.png", attribution: { author: "ARASAAC", sourceUrl: "https://arasaac.org/pictograms/es/2594" } }] }) });
  });
  await page.route("https://static.arasaac.org/**", (route) => route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=", "base64") }));
  await page.goto("/recipe");
  const image = page.getByRole("img", { name: "Pictograma de tomate" });
  await expect(image).toBeVisible();
  expect(await image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await image.dispatchEvent("error");
  await expect(page.getByText("Pictograma no disponible")).toBeVisible();
  await expect(page.getByText("tomate", { exact: true }).first()).toBeVisible();
});
