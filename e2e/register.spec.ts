import { expect, test } from "@playwright/test";

const shouldRunRegistrationFlow = process.env.E2E_REGISTER_FLOW === "true";
const emailDomain = process.env.E2E_REGISTER_EMAIL_DOMAIN ?? "example.com";

test.beforeEach(() => {
  test.skip(!shouldRunRegistrationFlow, "Define E2E_REGISTER_FLOW=true para crear usuarios reales durante el E2E de registro.");
});

test("registro con encuesta inicial crea sesion y entra en la app", async ({ page }) => {
  const timestamp = Date.now();
  const email = `notcooked-e2e-${timestamp}@${emailDomain}`;
  const password = `E2e-${timestamp}!`;

  await page.goto("/register");

  await page.getByRole("button", { name: /Estoy aprendiendo/i }).click();
  await page.getByRole("button", { name: /Continuar/i }).click();

  await page.getByLabel(/Presupuesto semanal/i).fill("40");
  await page.getByRole("button", { name: /Continuar/i }).click();

  await page.getByRole("button", { name: /Comer mejor/i }).click();
  await page.getByRole("button", { name: /Cada dia/i }).click();
  await page.getByRole("button", { name: /Planifico lo justo/i }).click();
  await page.getByLabel(/Personas para las que cocinas/i).fill("2");
  await page.getByRole("button", { name: /15-30 min/i }).click();
  await page.getByRole("button", { name: /Continuar/i }).click();

  await page.getByLabel("Nombre").fill("E2E Registro");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel(/Contrase/i).fill(password);
  await page.getByRole("button", { name: /Crear cuenta/i }).click();

  await expect(page).toHaveURL(/\/app$/, { timeout: 15_000 });
  await expect(page.getByRole("link", { name: /Generar/i }).first()).toBeVisible();
});
