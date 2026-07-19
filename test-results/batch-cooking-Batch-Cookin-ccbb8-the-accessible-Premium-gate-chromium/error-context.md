# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: batch-cooking.spec.ts >> Batch Cooking is visible to free users and opens the accessible Premium gate
- Location: e2e\batch-cooking.spec.ts:14:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: 'Batch Cooking', exact: true })
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for getByRole('heading', { name: 'Batch Cooking', exact: true })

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
  2  | import { expect, test } from "@playwright/test";
  3  | import { parse } from "dotenv";
  4  | 
  5  | function localEnv(): Record<string, string> {
  6  |   return parse(readFileSync(".env.local"));
  7  | }
  8  | 
  9  | function fakeJwt(userId: string, expiresAt: number): string {
  10 |   const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  11 |   return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: userId, exp: expiresAt, aud: "authenticated", email: "qa@example.test" })}.qa`;
  12 | }
  13 | 
  14 | test("Batch Cooking is visible to free users and opens the accessible Premium gate", async ({ page }) => {
  15 |   const env = localEnv();
  16 |   const supabaseUrl = env.VITE_SUPABASE_URL.replace(/\/$/, "");
  17 |   const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
  18 |   const userId = "00000000-0000-4000-8000-000000000123";
  19 |   const expiresAt = Math.floor(Date.now() / 1000) + 3_600;
  20 |   const user = {
  21 |     id: userId,
  22 |     aud: "authenticated",
  23 |     role: "authenticated",
  24 |     email: "qa@example.test",
  25 |     created_at: "2026-07-19T08:00:00.000Z",
  26 |     user_metadata: { display_name: "QA" },
  27 |   };
  28 |   const session = {
  29 |     access_token: fakeJwt(userId, expiresAt),
  30 |     refresh_token: "qa-refresh-token",
  31 |     expires_at: expiresAt,
  32 |     expires_in: 3_600,
  33 |     token_type: "bearer",
  34 |     user,
  35 |   };
  36 |   const profile = {
  37 |     id: userId,
  38 |     email: user.email,
  39 |     display_name: "QA",
  40 |     plan: "free",
  41 |     is_creator: false,
  42 |     subscription_status: "none",
  43 |     stripe_customer_id: null,
  44 |     stripe_subscription_id: null,
  45 |     premium_expires_at: null,
  46 |     preferences: {
  47 |       preferredLanguage: "es",
  48 |       tools: [],
  49 |       intolerances: ["Lactosa"],
  50 |       dietPresets: ["Mediterránea"],
  51 |       cookingLevel: "principiante",
  52 |       weeklyBudgetEuros: 50,
  53 |       studentMode: false,
  54 |       appTutorialCompleted: true,
  55 |     },
  56 |   };
  57 | 
  58 |   await page.route(`${supabaseUrl}/auth/v1/user*`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user) }));
  59 |   await page.route(`${supabaseUrl}/auth/v1/token*`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(session) }));
  60 |   await page.route(`${supabaseUrl}/rest/v1/**`, (route) => {
  61 |     const request = route.request();
  62 |     if (request.url().includes("/profiles")) {
  63 |       const objectResponse = request.headers().accept?.includes("object+json");
  64 |       return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(objectResponse ? profile : [profile]) });
  65 |     }
  66 |     return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  67 |   });
  68 |   await page.addInitScript(({ key, value }) => {
  69 |     localStorage.setItem(key, JSON.stringify(value));
  70 |     localStorage.setItem("notcooked-language", "es");
  71 |   }, { key: `sb-${projectRef}-auth-token`, value: session });
  72 | 
  73 |   await page.goto("/batch-cooking");
> 74 |   await expect(page.getByRole("heading", { name: "Batch Cooking", exact: true })).toBeVisible();
     |                                                                                   ^ Error: expect(locator).toBeVisible() failed
  75 |   await expect(page.locator("html")).toHaveAttribute("lang", "es");
  76 |   await expect(page.locator("#batch-days")).toHaveValue("7");
  77 |   await expect(page.getByText("Tu semana aparecerá aquí")).toBeVisible();
  78 | 
  79 |   await page.getByRole("button", { name: "Generar plan semanal" }).click();
  80 |   const dialog = page.getByRole("dialog");
  81 |   await expect(dialog.getByRole("heading", { name: "Función Premium" })).toBeVisible();
  82 |   await expect(dialog.locator(":focus")).toBeVisible();
  83 |   await page.keyboard.press("Escape");
  84 |   await expect(dialog).toBeHidden();
  85 | 
  86 |   await page.screenshot({ path: "docs/batch-cooking-implemented.png", fullPage: true });
  87 | });
  88 | 
```