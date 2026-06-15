import { expect, test } from "@playwright/test";
import { expectNoBlockingClientErrors } from "./helpers";

test("landing publica carga con CTAs principales", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/NotCooked/i);
  await expect(page.getByRole("link", { name: /Crear cuenta/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Ver Premium/i }).first()).toBeVisible();
  await expectNoBlockingClientErrors(page);
});

test("pricing no muestra Bizum y conserva pago con tarjeta", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: /Hazte Premium/i })).toBeVisible();
  await expect(page.getByText(/Pagar con tarjeta/i).first()).toBeVisible();
  await expect(page.getByText(/Bizum/i)).toHaveCount(0);
  await expectNoBlockingClientErrors(page);
});

test("paginas SEO publicas de guias son indexables", async ({ page }) => {
  await page.goto("/guias/recetas-rapidas");
  await expect(page.getByRole("link", { name: /Generar mi receta/i })).toBeVisible();
  await expect(page.locator('script[type="application/ld+json"]').first()).toBeAttached();
});

test("rutas privadas redirigen a login si no hay sesion", async ({ page }) => {
  await page.goto("/generate");
  await expect(page).toHaveURL(/\/login$/);
});
