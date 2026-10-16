# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: cook-images.spec.ts >> illustrated video exports a playable file and reuses generated step photos
- Location: e2e\cook-images.spec.ts:47:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: 'Generar vídeo ilustrado', exact: true })

```

# Page snapshot

```yaml
- main [ref=e3]:
  - generic [ref=e4]:
    - img [ref=e6]
    - heading "Supabase configuration is missing" [level=1] [ref=e8]
    - paragraph [ref=e9]: The app cannot start because this preview is missing the public Supabase variables. Add them in Vercel for the Preview and Production environments, then redeploy.
    - generic [ref=e10]:
      - paragraph [ref=e11]: "Required variables:"
      - list [ref=e12]:
        - listitem [ref=e13]: VITE_SUPABASE_URL
        - listitem [ref=e14]: VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY
        - listitem [ref=e15]: VITE_SUPABASE_PROJECT_ID (optional)
```

# Test source

```ts
  1   | ﻿import { readFileSync } from "node:fs";
  2   | import { parse } from "dotenv";
  3   | import { expect, test, type Page } from "@playwright/test";
  4   | 
  5   | async function signedIn(page: Page, used: number) {
  6   |   const env = parse(readFileSync(".env.local"));
  7   |   const url = env.VITE_SUPABASE_URL.replace(/\/$/, "");
  8   |   const uid = "00000000-0000-4000-8000-000000000321";
  9   |   const exp = Math.floor(Date.now() / 1000) + 3600;
  10  |   const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  11  |   const user = { id: uid, aud: "authenticated", role: "authenticated", email: "recipe-test@example.test", user_metadata: {} };
  12  |   const session = { access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: uid, exp, aud: "authenticated" })}.test`, refresh_token: "test", expires_at: exp, expires_in: 3600, token_type: "bearer", user };
  13  |   const profile = { id: uid, email: user.email, plan: "free", is_creator: false, subscription_status: "inactive",
  14  |     preferences: { preferredLanguage: "es", appTutorialCompleted: true, premiumTutorialCompleted: true, tools: [], dietPresets: [], intolerances: [], visualSupport: "photos" } };
  15  |   await page.route(`${url}/auth/v1/**`, (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify(route.request().url().includes("token") ? session : user) }));
  16  |   await page.route(`${url}/rest/v1/**`, (route) => {
  17  |     const request = route.request();
  18  |     let data: unknown = [];
  19  |     if (request.url().includes("/profiles")) data = request.headers().accept?.includes("object+json") ? profile : [profile];
  20  |     if (request.url().includes("/usage_limits") && request.url().includes("recipes_generated_today")) {
  21  |       const row = { recipes_generated_today: used, fridge_feature_used: false, date: new Date().toISOString().slice(0, 10) };
  22  |       data = request.headers().accept?.includes("object+json") ? row : [row];
  23  |     }
  24  |     return route.fulfill({ contentType: "application/json", body: JSON.stringify(data), headers: { "content-range": "0-0/0" } });
  25  |   });
  26  |   await page.addInitScript(({ key, session }) => {
  27  |     localStorage.setItem(key, JSON.stringify(session));
  28  |     localStorage.setItem("notcooked-language", "es");
  29  |   }, { key: `sb-${new URL(url).hostname.split(".")[0]}-auth-token`, session });
  30  | }
  31  | 
  32  | 
  33  | const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=";
  34  | 
  35  | async function videoRecipe(page: Page, withPhoto = false) {
  36  |   await signedIn(page, 1);
  37  |   await page.addInitScript(({ image, withPhoto }) => sessionStorage.setItem("notcooked-current-generated-recipe", JSON.stringify({
  38  |     title: "Tomate para vídeo", summary: { whatItIs: "Tomate", difficulty: "Fácil", estimatedTimeMinutes: 5 },
  39  |     servings: 2, baseServings: 2, kcal: 100, assumptions: [], tools: [], machineInstructions: [], variations: [],
  40  |     ingredients: [{ name: "tomate", quantity: 2, baseQuantity: 2, unit: "unidades", substitutions: [], budgetSubstitutions: [] }],
  41  |     steps: [{ title: "Cortar", instruction: "Corta el tomate en dados.", text: "Corta el tomate en dados.", timeMinutes: 2, stepIngredients: ["tomate"], visuals: [], ...(withPhoto ? { imageUrl: image } : {}) }],
  42  |     keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
  43  |   })), { image, withPhoto });
  44  |   await page.route("**/storage/v1/**", route => route.fulfill({ status: 503, body: "storage mocked unavailable" }));
  45  | }
  46  | 
  47  | test("illustrated video exports a playable file and reuses generated step photos", async ({ page }, testInfo) => {
  48  |   await videoRecipe(page);
  49  |   let calls = 0;
  50  |   await page.route("**/api/generate-recipe-image", route => {
  51  |     calls++;
  52  |     expect(route.request().postDataJSON().type).toBe("STEP_REFERENCE");
  53  |     expect(route.request().postDataJSON().prompt).toContain("Corta el tomate en dados.");
  54  |     return route.fulfill({ contentType: "application/json", body: JSON.stringify({ success: true, imageUrl: image }) });
  55  |   });
  56  |   await page.goto("/recipe");
> 57  |   await page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true }).click();
      |                                                                                    ^ Error: locator.click: Test timeout of 30000ms exceeded.
  58  |   const download = page.getByRole("link", { name: "Descargar vídeo" });
  59  |   await expect(download).toBeVisible({ timeout: 25000 });
  60  |   const player = page.locator("video");
  61  |   await expect.poll(() => player.evaluate((el: HTMLVideoElement) => el.videoWidth)).toBe(1280);
  62  |   const file = page.waitForEvent("download");
  63  |   await download.click();
  64  |   await (await file).saveAs(testInfo.outputPath("recipe-video.webm"));
  65  |   expect(await player.evaluate(async (el: HTMLVideoElement) => (await (await fetch(el.src)).blob()).size)).toBeGreaterThan(1000);
  66  |   await page.getByRole("button", { name: "Volver a generar vídeo" }).click();
  67  |   await expect(page.getByRole("button", { name: "Volver a generar vídeo" })).toBeEnabled({ timeout: 20000 });
  68  |   expect(calls).toBe(1);
  69  |   expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  70  |   await page.getByRole("heading", { name: "Vídeo ilustrado", exact: true }).scrollIntoViewIfNeeded();
  71  |   await page.screenshot({ path: testInfo.outputPath("recipe-video.png") });
  72  | });
  73  | 
  74  | test("illustrated video reports image failure and allows retry", async ({ page }) => {
  75  |   await videoRecipe(page);
  76  |   await page.route("**/api/generate-recipe-image", route => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "IMAGE_PROVIDER_AUTH" } }) }));
  77  |   await page.goto("/recipe");
  78  |   await page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true }).click();
  79  |   await expect(page.getByRole("alert").filter({ hasText: "imagen del paso 1" })).toBeVisible();
  80  |   await expect(page.getByRole("button", { name: "Reintentar vídeo" })).toBeEnabled();
  81  |   await expect(page.getByRole("link", { name: "Descargar vídeo" })).toHaveCount(0);
  82  | });
  83  | 
  84  | test("illustrated video cancels recording without offering an incomplete download", async ({ page }) => {
  85  |   await videoRecipe(page, true);
  86  |   await page.goto("/recipe");
  87  |   await page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true }).click();
  88  |   await expect(page.getByText("Montando el vídeo.", { exact: false })).toBeVisible();
  89  |   await page.getByRole("button", { name: "Cancelar vídeo" }).click();
  90  |   await expect(page.getByText("Generación cancelada.", { exact: true })).toBeVisible();
  91  |   await expect(page.getByRole("link", { name: "Descargar vídeo" })).toHaveCount(0);
  92  | });
  93  | 
  94  | test("illustrated video disables generation in unsupported browsers", async ({ page }) => {
  95  |   await videoRecipe(page);
  96  |   await page.addInitScript(() => Object.defineProperty(window, "MediaRecorder", { value: undefined, configurable: true }));
  97  |   await page.goto("/recipe");
  98  |   await expect(page.getByRole("button", { name: "Generar vídeo ilustrado", exact: true })).toBeDisabled();
  99  |   await expect(page.getByText("Este navegador no permite exportar vídeo.", { exact: false })).toBeVisible();
  100 | });
  101 | test("cooking generates AI references and retries missing pictograms for a free account", async ({ page }) => {
  102 |   await signedIn(page, 1);
  103 |   const recipe = {
  104 |     title: "Tomate de prueba", summary: { whatItIs: "Tomate", difficulty: "FÃ¡cil", estimatedTimeMinutes: 5 },
  105 |     servings: 2, baseServings: 2, kcal: 100, assumptions: [], tools: [], machineInstructions: [], variations: [],
  106 |     ingredients: [{ name: "tomate", quantity: 2, baseQuantity: 2, unit: "unidades", substitutions: [], budgetSubstitutions: [] }],
  107 |     steps: [{ title: "Cortar", text: "Corta el tomate en dados.", instruction: "Corta el tomate en dados.", timeMinutes: 2, stepIngredients: ["tomate"], visuals: [] },
  108 |       {title:"Servir",text:"Sirve el tomate.",instruction:"Sirve el tomate.",timeMinutes:1,stepIngredients:["tomate"],visuals:[]}],
  109 |     keyPoints: { criticalTechniques: [], commonMistakes: [], howToKnowItIsDone: [] },
  110 |   };
  111 |   await page.addInitScript(value=>sessionStorage.setItem("notcooked-current-generated-recipe",JSON.stringify(value)),recipe);
  112 |   let photos=0, pictograms=0, edge=0;
  113 |   await page.route("**/functions/v1/generate-recipe-image",route=>{edge++;return route.fulfill({status:403,body:"unexpected"});});
  114 |   await page.route("**/api/generate-recipe-image",route=>{
  115 |     photos++; expect(route.request().postDataJSON().type).toBe("STEP_REFERENCE");
  116 |     return route.fulfill({contentType:"application/json",body:JSON.stringify({success:true,imageUrl:image})});
  117 |   });
  118 |   await page.route("**/storage/v1/**",route=>route.fulfill({status:503,body:"storage mocked unavailable"}));
  119 |   await page.route("**/api/context?operation=step-visuals",route=>{
  120 |     if(route.request().postDataJSON().command) return route.fulfill({contentType:"application/json",body:JSON.stringify({visuals:[]})});
  121 |     pictograms++;
  122 |     if(pictograms===1)return route.fulfill({status:502,body:"unavailable"});
  123 |     return route.fulfill({contentType:"application/json",body:JSON.stringify({visuals:[{id:"generated-tomate",url:image,altText:"tomate",type:"pictogram",orderIndex:0}]})});
  124 |   });
  125 |   await page.goto("/recipe");
  126 |   await page.getByRole("button",{name:/cocinar/i}).first().click();
  127 |   await page.getByRole("button",{name:"Empezar a cocinar"}).click();
  128 |   await expect(page.getByRole("img",{name:/Referencia visual del paso 1/})).toBeVisible();
  129 |   expect(await page.getByRole("img",{name:/Referencia visual del paso 1/}).evaluate((img: HTMLImageElement)=>img.complete && img.naturalWidth>0)).toBe(true);
  130 |   expect(photos).toBe(1); expect(edge).toBe(0);
  131 |   await expect(page.getByText("Cargando apoyo visual",{exact:false})).toHaveCount(0);
  132 |   await page.getByRole("button",{name:"Pictogramas",exact:true}).click();
  133 |   await page.getByRole("button",{name:"Reintentar",exact:true}).click();
  134 |   await expect(page.getByText("Pictogramas generados con IA.")).toBeVisible();
  135 |   expect(pictograms).toBe(2);
  136 |   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  137 |   await page.screenshot({path:test.info().outputPath("pictograms.png"),fullPage:true});
  138 |   await page.getByRole("button",{name:"Foto IA",exact:true}).click();
  139 |   await page.getByRole("button",{name:"Siguiente",exact:true}).click();
  140 |   await expect(page.getByRole("img",{name:/Referencia visual del paso 2/})).toBeVisible();
  141 |   expect(photos).toBe(2);
  142 |   await page.getByRole("button",{name:"Anterior",exact:true}).click();
  143 |   await expect(page.getByRole("img",{name:/Referencia visual del paso 1/})).toBeVisible();
  144 |   expect(photos).toBe(2); expect(edge).toBe(0);
  145 | });
  146 | 
  147 | 
```