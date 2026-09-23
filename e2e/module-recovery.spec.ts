import { expect, test } from "@playwright/test";

test("offers a reload when a page module is missing and recovers", async ({ page }) => {
  const modulePattern = "**/assets/UniversalAccessPage-*.js";
  await page.route(modulePattern, (route) => route.fulfill({
    status: 404,
    contentType: "text/plain",
    body: "Not found",
  }));
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { name: "No se ha podido cargar la página" })).toBeVisible();
  const reload = page.getByRole("button", { name: "Recargar página" });
  await page.keyboard.press("Tab");
  await expect(reload).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.unroute(modulePattern);
  await reload.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator("main")).toBeVisible();
});
