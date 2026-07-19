import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { parse } from "dotenv";

function localEnv(): Record<string, string> {
  return parse(readFileSync(".env.local"));
}

function fakeJwt(userId: string, expiresAt: number): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: userId, exp: expiresAt, aud: "authenticated", email: "qa@example.test" })}.qa`;
}

test("Batch Cooking is visible to free users and opens the accessible Premium gate", async ({ page }) => {
  const env = localEnv();
  const supabaseUrl = env.VITE_SUPABASE_URL.replace(/\/$/, "");
  const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
  const userId = "00000000-0000-4000-8000-000000000123";
  const expiresAt = Math.floor(Date.now() / 1000) + 3_600;
  const user = {
    id: userId,
    aud: "authenticated",
    role: "authenticated",
    email: "qa@example.test",
    created_at: "2026-07-19T08:00:00.000Z",
    user_metadata: { display_name: "QA" },
  };
  const session = {
    access_token: fakeJwt(userId, expiresAt),
    refresh_token: "qa-refresh-token",
    expires_at: expiresAt,
    expires_in: 3_600,
    token_type: "bearer",
    user,
  };
  const profile = {
    id: userId,
    email: user.email,
    display_name: "QA",
    plan: "free",
    is_creator: false,
    subscription_status: "none",
    stripe_customer_id: null,
    stripe_subscription_id: null,
    premium_expires_at: null,
    preferences: {
      preferredLanguage: "es",
      tools: [],
      intolerances: ["Lactosa"],
      dietPresets: ["Mediterránea"],
      cookingLevel: "principiante",
      weeklyBudgetEuros: 50,
      studentMode: false,
      appTutorialCompleted: true,
    },
  };

  await page.route(`${supabaseUrl}/auth/v1/user*`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user) }));
  await page.route(`${supabaseUrl}/auth/v1/token*`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(session) }));
  await page.route(`${supabaseUrl}/rest/v1/**`, (route) => {
    const request = route.request();
    if (request.url().includes("/profiles")) {
      const objectResponse = request.headers().accept?.includes("object+json");
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(objectResponse ? profile : [profile]) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, JSON.stringify(value));
    localStorage.setItem("notcooked-language", "es");
  }, { key: `sb-${projectRef}-auth-token`, value: session });

  await page.goto("/batch-cooking");
  await expect(page.getByRole("heading", { name: "Batch Cooking", exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.locator("#batch-days")).toHaveValue("7");
  await expect(page.getByText("Tu semana aparecerá aquí")).toBeVisible();

  await page.getByRole("button", { name: "Generar plan semanal" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "Función Premium" })).toBeVisible();
  await expect(dialog.locator(":focus")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.screenshot({ path: "docs/batch-cooking-implemented.png", fullPage: true });
});
