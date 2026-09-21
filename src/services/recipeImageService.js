 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } async function _asyncNullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return await rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { supabase } from "@/integrations/supabase/client";


import { recipeImageStorageService } from "@/services/recipeImageStorageService";
import { requestStepVisuals } from "@/services/stepVisualService";







function isRateLimitedError(error) {
  if (!error || typeof error !== "object") return false;
  const row = error 




;
  const status = typeof row.status === "number" ? row.status : _optionalChain([row, 'access', _ => _.context, 'optionalAccess', _2 => _2.status]);
  const text = `${String(_nullishCoalesce(row.name, () => ( "")))} ${String(_nullishCoalesce(row.message, () => ( "")))}`.toLowerCase();
  return status === 429
    || text.includes("429")
    || text.includes("rate_limited")
    || text.includes("too many")
    || text.includes("demasiadas");
}

async function callEdgeImage(prompt) {
  try {
    const { data, error } = await supabase.functions.invoke("generate-recipe-image", { body: { prompt } });
    if (error) {
      return {
        imageUrl: null,
        rateLimited: isRateLimitedError(error),
        retryable: isRetryableImageError(error),
      };
    }
    return { imageUrl: _nullishCoalesce((_optionalChain([data, 'optionalAccess', _3 => _3.imageUrl]) ), () => ( null)), rateLimited: false, retryable: false };
  } catch (error) {
    console.warn("No se pudo generar imagen con Supabase Edge", error);
    return { imageUrl: null, rateLimited: false, retryable: true };
  }
}

async function callVercelImage(prompt) {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = _optionalChain([sessionData, 'access', _4 => _4.session, 'optionalAccess', _5 => _5.access_token]);
    if (!accessToken) return { imageUrl: null, rateLimited: false, retryable: false };

    const response = await fetch("/api/generate-recipe-image", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      console.warn("No se pudo generar imagen con Vercel", {
        status: response.status,
        error: _optionalChain([data, 'optionalAccess', _6 => _6.error]),
      });
      return {
        imageUrl: null,
        rateLimited: response.status === 429,
        retryable: isRetryableStatus(response.status),
      };
    }
    const imageUrl = typeof _optionalChain([data, 'optionalAccess', _7 => _7.imageUrl]) === "string" ? data.imageUrl : null;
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

async function callImage(prompt) {
  const vercel = await callVercelImage(prompt);
  if (vercel.rateLimited) return null;
  const imageUrl = await _asyncNullishCoalesce(vercel.imageUrl, async () => ( (vercel.retryable ? (await callEdgeImage(prompt)).imageUrl : null)));
  if (!imageUrl) return null;
  return recipeImageStorageService.persist(imageUrl);
}

function isRetryableStatus(status) {
  return status === 408 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function isRetryableImageError(error) {
  if (!error || typeof error !== "object") return true;
  const row = error ;
  const status = typeof row.status === "number" ? row.status : _optionalChain([row, 'access', _8 => _8.context, 'optionalAccess', _9 => _9.status]);
  return typeof status === "number" ? isRetryableStatus(status) : true;
}

export const recipeImageService = {
  async forRecipe(recipe) {
    const prompt = `Foto realista y apetitosa de un plato emplatado profesionalmente: "${recipe.title}". ${recipe.summary.whatItIs}. Estilo fotografía gastronómica, luz natural, fondo desenfocado, primer plano del plato. Sin texto.`;
    return callImage(prompt);
  },

  async forStep(recipe, step, index) {
    const ing = _optionalChain([step, 'access', _10 => _10.stepIngredients, 'optionalAccess', _11 => _11.slice, 'call', _12 => _12(0, 6), 'access', _13 => _13.join, 'call', _14 => _14(", ")]) || "";
    try {
      const visuals = await requestStepVisuals(
        "photos",
        `${step.text} ${ing}`.trim(),
        _nullishCoalesce(_optionalChain([step, 'access', _15 => _15.stepIngredients, 'optionalAccess', _16 => _16.slice, 'call', _17 => _17(0, 8)]), () => ( [])),
        "es",
      );
      const pexelsUrl = _optionalChain([visuals, 'access', _18 => _18.find, 'call', _19 => _19((visual) => visual.type === "photo"), 'optionalAccess', _20 => _20.url]);
      if (pexelsUrl) return recipeImageStorageService.persist(pexelsUrl);
    } catch (error) {
      console.warn("No se pudo obtener una referencia de Pexels; se usará el fallback de imagen", error);
    }

    const prompt = `Foto orientativa del paso ${index + 1} de la receta "${recipe.title}": ${step.text}. Ingredientes visibles: ${ing}. Estilo fotografía culinaria realista, perspectiva cenital o lateral, sin texto.`;
    return callImage(prompt);
  },
};
