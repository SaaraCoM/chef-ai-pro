 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";


import { recipeImageStorageService } from "@/services/recipeImageStorageService";
import { buildRecipeCoverPrompt, buildRecipeStepPrompt } from "@/services/recipeImagePrompt";







async function callVercelImage(prompt, type, signal) {
  try {
    _optionalChain([signal, 'optionalAccess', _ => _.throwIfAborted, 'call', _2 => _2()]);
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = _optionalChain([sessionData, 'access', _3 => _3.session, 'optionalAccess', _4 => _4.access_token]);
    if (!accessToken) return { imageUrl: null, rateLimited: false, retryable: false };

    const response = await fetch("/api/generate-recipe-image", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt, description: prompt, type }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.warn("No se pudo generar imagen con Vercel", {
        status: response.status,
        error: _optionalChain([data, 'optionalAccess', _5 => _5.error]),
      });
      return {
        imageUrl: null,
        rateLimited: response.status === 429,
        retryable: isRetryableStatus(response.status),
      };
    }
    const imageUrl = typeof _optionalChain([data, 'optionalAccess', _6 => _6.imageUrl]) === "string" ? data.imageUrl : null;
    return {
      imageUrl,
      rateLimited: false,
      retryable: !imageUrl,
    };
  } catch (error) {
    _optionalChain([signal, 'optionalAccess', _7 => _7.throwIfAborted, 'call', _8 => _8()]);
    console.warn("No se pudo contactar con Vercel para generar imagen", error);
    return { imageUrl: null, rateLimited: false, retryable: true };
  }
}

async function callImage(prompt, type, signal) {
  const vercel = await callVercelImage(prompt, type, signal);
  _optionalChain([signal, 'optionalAccess', _9 => _9.throwIfAborted, 'call', _10 => _10()]);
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
    return callImage(buildRecipeCoverPrompt(recipe), "COVER");
  },

  async forStep(recipe, step, index, signal) {
    return callImage(buildRecipeStepPrompt(recipe, step, index), "STEP_REFERENCE", signal);
  },
};
