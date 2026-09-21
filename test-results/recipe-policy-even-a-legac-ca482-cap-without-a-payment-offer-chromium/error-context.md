# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: recipe-policy.spec.ts >> even a legacy Premium creator sees the same cap without a payment offer
- Location: e2e\recipe-policy.spec.ts:32:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('10 / 10', { exact: true })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for getByText('10 / 10', { exact: true })

```

```yaml
- main:
  - img
  - heading "Supabase configuration is missing" [level=1]
  - paragraph: The app cannot start because this preview is missing the public Supabase variables. Add them in Vercel for the Preview and Production environments, then redeploy.
  - paragraph: "Required variables:"
  - list:
    - listitem: VITE_SUPABASE_URL
    - listitem: VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY
    - listitem: VITE_SUPABASE_PROJECT_ID (optional)
```

# Test source

```ts
  1  | import { readFileSync } from "node:fs";
  2  | import { parse } from "dotenv";
  3  | import { expect, test, type Page } from "@playwright/test";
  4  | 
  5  | async function signedIn(page: Page, used: number) {
  6  |   const env = parse(readFileSync(".env.local"));
  7  |   const url = env.VITE_SUPABASE_URL.replace(/\/$/, "");
  8  |   const uid = "00000000-0000-4000-8000-000000000321";
  9  |   const exp = Math.floor(Date.now() / 1000) + 3600;
  10 |   const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  11 |   const user = { id: uid, aud: "authenticated", role: "authenticated", email: "recipe-test@example.test", user_metadata: {} };
  12 |   const session = { access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: uid, exp, aud: "authenticated" })}.test`, refresh_token: "test", expires_at: exp, expires_in: 3600, token_type: "bearer", user };
  13 |   const profile = { id: uid, email: user.email, plan: "premium", is_creator: true, subscription_status: "active",
  14 |     preferences: { preferredLanguage: "es", appTutorialCompleted: true, premiumTutorialCompleted: true, tools: [], dietPresets: [], intolerances: [], visualSupport: "pictograms" } };
  15 |   await page.route(`${url}/auth/v1/**`, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(route.request().url().includes("token") ? session : user) }));
  16 |   await page.route(`${url}/rest/v1/**`, (route) => {
  17 |     const request = route.request();
  18 |     let data: unknown = [];
  19 |     if (request.url().includes("/profiles")) data = request.headers().accept?.includes("object+json") ? profile : [profile];
  20 |     if (request.url().includes("/usage_limits") && request.url().includes("recipes_generated_today")) {
  21 |       const row = { recipes_generated_today: used, fridge_feature_used: false, date: new Date().toISOString().slice(0, 10) };
  22 |       data = request.headers().accept?.includes("object+json") ? row : [row];
  23 |     }
  24 |     return route.fulfill({ contentType: "application/json", body: JSON.stringify(data), headers: { "content-range": "0-0/0" } });
  25 |   });
  26 |   await page.addInitScript(({ key, session }) => {
  27 |     localStorage.setItem(key, JSON.stringify(session));
  28 |     localStorage.setItem("notcooked-language", "es");
  29 |   }, { key: `sb-${new URL(url).hostname.split(".")[0]}-auth-token`, session });
  30 | }
  31 | 
  32 | test("even a legacy Premium creator sees the same cap without a payment offer", async ({ page }) => {
  33 |   await signedIn(page, 10);
  34 |   let requests = 0;
  35 |   await page.route("**/api/generate-recipe", (route) => { requests++; return route.fulfill({ status: 500, body: "unexpected" }); });
  36 |   await page.goto("/generate");
> 37 |   await expect(page.getByText("10 / 10", { exact: true })).toBeVisible();
     |                                                            ^ Error: expect(locator).toBeVisible() failed
  38 |   await page.locator("#desiredDish").fill("Arroz con tomate");
  39 |   await page.getByRole("button", { name: "Generar receta", exact: true }).click();
  40 |   await expect(page.getByRole("dialog")).toContainText("10 recetas al día");
  41 |   await expect(page.getByRole("dialog")).not.toContainText("Premium");
  42 |   expect(requests).toBe(0);
  43 |   await page.getByRole("button", { name: "Entendido" }).click();
  44 |   await expect(page.getByRole("dialog")).toHaveCount(0);
  45 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  46 |   await page.screenshot({ path: `test-results/recipe-quota-${test.info().project.name}.png`, fullPage: true });
  47 | });
  48 | 
  49 | test("ingredient API_IMAGE commands render pictograms and recover from missing images", async ({ page }) => {
  50 |   await signedIn(page, 1);
  51 |   const recipe = {
  52 |     title: "Arroz con tomate", summary: { whatItIs: "Arroz sencillo", difficulty: "Fácil", estimatedTimeMinutes: 20 },
  53 |     servings: 2, baseServings: 2, kcal: 300, assumptions: [], tools: [], machineInstructions: [], variations: [],
  54 |     ingredients: [{ name: "tomate", quantity: 2, baseQuantity: 2, unit: "unidades", substitutions: [], budgetSubstitutions: [] }],
  55 |     steps: [{ title: "Cortar", text: "Corta el tomate en dados pequeños.", instruction: "Corta el tomate en dados pequeños.", timeMinutes: 2, timerSeconds: 120, stepIngredients: ["tomate"] }],
  56 |     keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
  57 |   };
  58 |   await page.addInitScript((value) => sessionStorage.setItem("notcooked-current-generated-recipe", JSON.stringify(value)), recipe);
  59 |   await page.route("**/api/context?operation=step-visuals", async (route) => {
  60 |     expect(route.request().postDataJSON()).toEqual({ command: '[API_IMAGE: {"query":"tomate","type":"pictogram"}]' });
  61 |     await route.fulfill({ contentType: "application/json", body: JSON.stringify({ visuals: [{ id: "tomate", type: "pictogram", altText: "tomate", orderIndex: 0,
  62 |       url: "https://static.arasaac.org/pictograms/2594/2594_500.png", attribution: { author: "ARASAAC", sourceUrl: "https://arasaac.org/pictograms/es/2594" } }] }) });
  63 |   });
  64 |   await page.route("https://static.arasaac.org/**", (route) => route.fulfill({ contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=", "base64") }));
  65 |   await page.goto("/recipe");
  66 |   const image = page.getByRole("img", { name: "Pictograma de tomate" });
  67 |   await expect(image).toBeVisible();
  68 |   expect(await image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  69 |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  70 |   await image.dispatchEvent("error");
  71 |   await expect(page.getByText("Pictograma no disponible")).toBeVisible();
  72 |   await expect(page.getByText("tomate", { exact: true }).first()).toBeVisible();
  73 | });
  74 | 
```