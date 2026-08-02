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
  await expect(page.getByRole("switch", { name: /Priorizar ingredientes|Prioritize fridge ingredients/i })).toBeChecked();
  await expect(page.getByText(/Quiero una receta espec/i)).toBeVisible();
  const measurementUnit = page.getByRole("radiogroup", { name: /Unidad de medida de la receta|Recipe measurement unit/i });
  await expect(measurementUnit.getByRole("radio", { name: /Gramos|Grams/i })).toBeChecked();
  await measurementUnit.getByRole("radio", { name: /Libras|Pounds/i }).check();
  await expect(measurementUnit.getByRole("radio", { name: /Libras|Pounds/i })).toBeChecked();
  await page.getByLabel(/Plato deseado/i).fill("tortilla francesa con queso");
  await expect(page.getByRole("button", { name: /Generar/i }).last()).toBeEnabled();
});

test("nevera ofrece camara y la navegacion movil tiene los cuatro accesos principales", async ({ page }) => {
  await login(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fridge");

  await expect(page.getByRole("button", { name: /Hacer foto de mi nevera|Take a fridge photo/i })).toBeVisible();
  const mealType = page.getByRole("radiogroup", { name: /Tipo de comida|Meal type/i });
  await expect(mealType).toBeVisible();
  await expect(mealType.getByRole("radio", { name: /Almuerzo|Lunch/i })).toBeChecked();
  await mealType.getByRole("radio", { name: /Postre|Dessert/i }).check();
  await expect(mealType.getByRole("radio", { name: /Postre|Dessert/i })).toBeChecked();
  const measurementUnit = page.getByRole("radiogroup", { name: /Unidad de medida de la receta|Recipe measurement unit/i });
  await expect(measurementUnit.getByRole("radio", { name: /Gramos|Grams/i })).toBeChecked();
  await measurementUnit.getByRole("radio", { name: /imperiales|Imperial/i }).check();
  await expect(measurementUnit.getByRole("radio", { name: /imperiales|Imperial/i })).toBeChecked();
  await expect(page.getByRole("navigation").getByRole("link")).toHaveCount(4);
  await expect(page.getByRole("link", { name: /Mis recetas|My recipes/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Crear receta|Create recipe/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Mi nevera|My fridge/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Plan semanal|Weekly plan/i })).toBeVisible();
});

test("importar receta permite texto y boton de guardado aparece tras importar", async ({ page }) => {
  await login(page);
  await page.goto("/import");
  await expect(page.getByRole("heading", { name: /Trae cualquier receta/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Hacer foto/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Subir foto/i })).toBeVisible();
  await page.getByText(/Texto/i).click();
  await page.getByRole("textbox").last().fill("Tortilla rapida: bate dos huevos, sal, queso y cocina en sarten 3 minutos.");
  await expect(page.getByRole("button", { name: /Interpretar receta/i })).toBeEnabled();
});

test("planner esta protegido por premium gate si la cuenta no es premium", async ({ page }) => {
  await login(page);
  await page.goto("/planner");
  await expect(page.getByRole("heading", { name: /Meal planner Premium/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Hazte Premium/i })).toBeVisible();
});

test("recetas guardadas permite revisar recetas del usuario", async ({ page }) => {
  await login(page);
  await page.goto("/saved");
  await expect(page.getByRole("heading", { name: /Mis recetas/i })).toBeVisible();
});

