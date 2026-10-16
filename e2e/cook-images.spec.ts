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
  const profile = { id: uid, email: user.email, plan: "free", is_creator: false, subscription_status: "inactive",
    preferences: { preferredLanguage: "es", appTutorialCompleted: true, premiumTutorialCompleted: true, tools: [], dietPresets: [], intolerances: [], visualSupport: "photos" } };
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


const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";

async function videoRecipe(page: Page, withPhoto = false) {
  await signedIn(page, 1);
  await page.addInitScript(({ image, withPhoto }) => sessionStorage.setItem("notcooked-current-generated-recipe", JSON.stringify({
    title: "Tomate para vídeo", summary: { whatItIs: "Tomate", difficulty: "Fácil", estimatedTimeMinutes: 5 },
    servings: 2, baseServings: 2, kcal: 100, assumptions: [], tools: [], machineInstructions: [], variations: [],
    ingredients: [{ name: "tomate", quantity: 2, baseQuantity: 2, unit: "unidades", substitutions: [], budgetSubstitutions: [] }],
    steps: [{ title: "Cortar", instruction: "Corta el tomate en dados.", text: "Corta el tomate en dados.", timeMinutes: 2, stepIngredients: ["tomate"], visuals: [], ...(withPhoto ? { imageUrl: image } : {}) }],
    keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
  })), { image, withPhoto });
  await page.route("**/storage/v1/**", route => route.fulfill({ status: 503, body: "storage mocked unavailable" }));
}

test("illustrated video exports a playable file and reuses generated step photos", async ({ page }, testInfo) => {
  await videoRecipe(page);
  let calls = 0;
  await page.route("**/api/generate-recipe-image", route => {
    calls++;
    expect(route.request().postDataJSON().type).toBe("STEP_REFERENCE");
    expect(route.request().postDataJSON().prompt).toContain("Corta el tomate en dados.");
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ success: true, imageUrl: image }) });
  });
  await page.goto("/recipe");
  await page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true }).click();
  const download = page.getByRole("link", { name: "Descargar vídeo" });
  await expect(download).toBeVisible({ timeout: 25000 });
  const player = page.locator("video");
  await expect.poll(() => player.evaluate((el: HTMLVideoElement) => el.videoWidth)).toBe(1280);
  const file = page.waitForEvent("download");
  await download.click();
  await (await file).saveAs(testInfo.outputPath("recipe-video.webm"));
  expect(await player.evaluate(async (el: HTMLVideoElement) => (await (await fetch(el.src)).blob()).size)).toBeGreaterThan(1000);
  await page.getByRole("button", { name: "Volver a generar vídeo" }).click();
  await expect(page.getByRole("button", { name: "Volver a generar vídeo" })).toBeEnabled({ timeout: 20000 });
  expect(calls).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("heading", { name: "Vídeo ilustrado", exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath("recipe-video.png") });
});

test("illustrated video reports image failure and allows retry", async ({ page }) => {
  await videoRecipe(page);
  await page.route("**/api/generate-recipe-image", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "IMAGE_PROVIDER_AUTH" } }) }));
  await page.goto("/recipe");
  await page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "imagen del paso 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reintentar vídeo" })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Descargar vídeo" })).toHaveCount(0);
});

test("illustrated video cancels recording without offering an incomplete download", async ({ page }) => {
  await videoRecipe(page, true);
  await page.goto("/recipe");
  await page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true }).click();
  await expect(page.getByText("Montando el vídeo.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Cancelar vídeo" }).click();
  await expect(page.getByText("Generación cancelada.", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Descargar vídeo" })).toHaveCount(0);
});

test("illustrated video disables generation in unsupported browsers", async ({ page }) => {
  await videoRecipe(page);
  await page.addInitScript(() => Object.defineProperty(window, "MediaRecorder", { value: undefined, configurable: true }));
  await page.goto("/recipe");
  await expect(page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true })).toBeDisabled();
  await expect(page.getByText("Este navegador no permite exportar vídeo.", { exact: false })).toBeVisible();
});
test("cooking generates AI references and retries missing pictograms for a free account", async ({ page }) => {
  await signedIn(page, 1);
  const recipe = {
    title: "Tomate de prueba", summary: { whatItIs: "Tomate", difficulty: "FÃ¡cil", estimatedTimeMinutes: 5 },
    servings: 2, baseServings: 2, kcal: 100, assumptions: [], tools: [], machineInstructions: [], variations: [],
    ingredients: [{ name: "tomate", quantity: 2, baseQuantity: 2, unit: "unidades", substitutions: [], budgetSubstitutions: [] }],
    steps: [{ title: "Cortar", text: "Corta el tomate en dados.", instruction: "Corta el tomate en dados.", timeMinutes: 2, stepIngredients: ["tomate"], visuals: [] },
      {title:"Servir",text:"Sirve el tomate.",instruction:"Sirve el tomate.",timeMinutes:1,stepIngredients:["tomate"],visuals:[]}],
    keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
  };
  await page.addInitScript(value=>sessionStorage.setItem("notcooked-current-generated-recipe",JSON.stringify(value)),recipe);
  let photos=0, pictograms=0, edge=0;
  await page.route("**/functions/v1/generate-recipe-image",route=>{edge++;return route.fulfill({status:403,body:"unexpected"});});
  await page.route("**/api/generate-recipe-image",route=>{
    photos++; expect(route.request().postDataJSON().type).toBe("STEP_REFERENCE");
    return route.fulfill({contentType:"application/json",body:JSON.stringify({success:true,imageUrl:image})});
  });
  await page.route("**/storage/v1/**",route=>route.fulfill({status:503,body:"storage mocked unavailable"}));
  await page.route("**/api/context?operation=step-visuals",route=>{
    if(route.request().postDataJSON().command) return route.fulfill({contentType:"application/json",body:JSON.stringify({visuals:[]})});
    pictograms++;
    if(pictograms===1)return route.fulfill({status:502,body:"unavailable"});
    return route.fulfill({contentType:"application/json",body:JSON.stringify({visuals:[{id:"generated-tomate",url:image,altText:"tomate",type:"pictogram",orderIndex:0}]})});
  });
  await page.goto("/recipe");
  await page.getByRole("button",{name:/cocinar/i}).first().click();
  await page.getByRole("button",{name:"Empezar a cocinar"}).click();
  await expect(page.getByRole("img",{name:/Referencia visual del paso 1/})).toBeVisible();
  expect(await page.getByRole("img",{name:/Referencia visual del paso 1/}).evaluate((img: HTMLImageElement)=>img.complete && img.naturalWidth>0)).toBe(true);
  expect(photos).toBe(1); expect(edge).toBe(0);
  await expect(page.getByText("Cargando apoyo visual",{exact:false})).toHaveCount(0);
  await page.getByRole("button",{name:"Pictogramas",exact:true}).click();
  await page.getByRole("button",{name:"Reintentar",exact:true}).click();
  await expect(page.getByText("Pictogramas generados con IA.")).toBeVisible();
  expect(pictograms).toBe(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:test.info().outputPath("pictograms.png"),fullPage:true});
  await page.getByRole("button",{name:"Foto IA",exact:true}).click();
  await page.getByRole("button",{name:"Siguiente",exact:true}).click();
  await expect(page.getByRole("img",{name:/Referencia visual del paso 2/})).toBeVisible();
  expect(photos).toBe(2);
  await page.getByRole("button",{name:"Anterior",exact:true}).click();
  await expect(page.getByRole("img",{name:/Referencia visual del paso 1/})).toBeVisible();
  expect(photos).toBe(2); expect(edge).toBe(0);
});

