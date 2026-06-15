import { expect, type Page, test } from "@playwright/test";

export const e2eCredentials = {
  email: process.env.E2E_EMAIL ?? "",
  password: process.env.E2E_PASSWORD ?? "",
};

export function requireE2ECredentials() {
  test.skip(!e2eCredentials.email || !e2eCredentials.password, "Define E2E_EMAIL y E2E_PASSWORD para ejecutar flujos autenticados.");
}

export async function login(page: Page) {
  requireE2ECredentials();
  await page.goto("/login");
  await page.getByLabel("Email").fill(e2eCredentials.email);
  await page.getByLabel(/Contrase/i).fill(e2eCredentials.password);
  await page.getByRole("button", { name: /^Entrar$/i }).click();
  await expect(page).toHaveURL(/\/app$/);
}

export async function expectNoBlockingClientErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.waitForLoadState("networkidle");
  expect(errors.filter((error) => !error.includes("manifest.webmanifest"))).toEqual([]);
}
