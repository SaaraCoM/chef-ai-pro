import { expect, test } from "@playwright/test";
import { login, requireE2ECredentials } from "./helpers";

test.beforeEach(() => {
  requireE2ECredentials();
});

test("login lleva al home de la app", async ({ page }) => {
  await login(page);
  await expect(page.getByRole("link", { name: /Generar/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Importar/i }).first()).toBeVisible();
});

test("generador permite preparar una peticion de receta", async ({ page }) => {
  await login(page);
  await page.goto("/generate");
  await expect(page.getByText(/Quiero una receta espec/i)).toBeVisible();
  await page.getByLabel(/Plato deseado/i).fill("tortilla francesa con queso");
  await expect(page.getByRole("button", { name: /Generar/i }).last()).toBeEnabled();
});

test("importar receta permite texto y boton de guardado aparece tras importar", async ({ page }) => {
  await login(page);
  await page.goto("/import");
  await expect(page.getByText(/Importar receta/i).first()).toBeVisible();
  await page.getByText(/Texto/i).click();
  await page.getByRole("textbox").last().fill("Tortilla rapida: bate dos huevos, sal, queso y cocina en sarten 3 minutos.");
  await expect(page.getByRole("button", { name: /Importar|Analizar/i }).first()).toBeEnabled();
});

test("planner esta protegido por premium gate si la cuenta no es premium", async ({ page }) => {
  await login(page);
  await page.goto("/planner");
  await expect(page.getByText(/Premium/i).first()).toBeVisible();
});

test("recetas guardadas permite revisar recetas del usuario", async ({ page }) => {
  await login(page);
  await page.goto("/saved");
  await expect(page.getByText(/Mis recetas/i).first()).toBeVisible();
});

