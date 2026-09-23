 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";


import { recipeImageStorageService } from "@/services/recipeImageStorageService";







async function callVercelImage(prompt, type) {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = _optionalChain([sessionData, 'access', _ => _.session, 'optionalAccess', _2 => _2.access_token]);
    if (!accessToken) return { imageUrl: null, rateLimited: false, retryable: false };

    const response = await fetch("/api/generate-recipe-image", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt, description: prompt, type }),
      signal: AbortSignal.timeout(60000),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.warn("No se pudo generar imagen con Vercel", {
        status: response.status,
        error: _optionalChain([data, 'optionalAccess', _3 => _3.error]),
      });
      return {
        imageUrl: null,
        rateLimited: response.status === 429,
        retryable: isRetryableStatus(response.status),
      };
    }
    const imageUrl = typeof _optionalChain([data, 'optionalAccess', _4 => _4.imageUrl]) === "string" ? data.imageUrl : null;
    return {
      imageUrl,
      rateLimited: false,
      retryable: !imageUrl,
    };
  } catch (error) {
    console.warn("No se pudo contactar con Vercel para generar imagen", error);
    return { imageUrl: null, rateLimited: false, retryable: true };
  }
}

async function callImage(prompt, type) {
  const vercel = await callVercelImage(prompt, type);
  if (vercel.rateLimited) return null;
  const imageUrl = vercel.imageUrl;
  if (!imageUrl) return null;
  return recipeImageStorageService.persist(imageUrl);
}

function isRetryableStatus(status) {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

export const recipeImageService = {
  async forRecipe(recipe) {
    const prompt = `Foto realista y apetitosa de un plato emplatado profesionalmente: "${recipe.title}". ${recipe.summary.whatItIs}. Estilo fotografía gastronómica, luz natural, fondo desenfocado, primer plano del plato. Sin texto.`;
    return callImage(prompt, "COVER");
  },

  async forStep(recipe, step, index) {
    const ing = _optionalChain([step, 'access', _5 => _5.stepIngredients, 'optionalAccess', _6 => _6.slice, 'call', _7 => _7(0, 6), 'access', _8 => _8.join, 'call', _9 => _9(", ")]) || "";
    const prompt = `Detailed culinary process photograph for step ${index + 1} of recipe "${recipe.title}". Show exactly this action: ${step.text}. Visible ingredients: ${ing || "the ingredients named in the instruction"}. Realistic food photography, clear hands and utensils, overhead or 45-degree view, natural light, accurate food textures, no text, no logos, no decorative plating that hides the action.`;
    return callImage(prompt, "STEP_REFERENCE");
  },
};
