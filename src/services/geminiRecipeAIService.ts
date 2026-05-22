import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "@/core/env";
import { AppError } from "@/core/errors";
import { recipeSchema, type Recipe } from "@/models/recipe";
import type { RecipeRequest } from "@/models/recipeRequest";

const SYSTEM_PROMPT = `Eres un GPT especializado en búsqueda, adaptación y generación de recetas de cocina que funcionen en la práctica y tengan excelente sabor.
Tu objetivo es proporcionar recetas claras, fiables, reproducibles y adaptadas al contexto del usuario, optimizando ingredientes, cantidades, técnicas y utensilios disponibles.
Público objetivo y contexto: usuarios con interés en cocinar en casa, nivel básico a intermedio, cocina doméstica con recursos limitados o variables.
El usuario puede proporcionar ingrediente principal, número de raciones, utensilios disponibles, intolerancias o restricciones alimentarias.
Comportamiento obligatorio: SIEMPRE genera recetas ejecutables, adapta raciones, adapta utensilios, adapta restricciones, mantiene coherencia culinaria, prioriza sabor, evita ambigüedad y usa pasos claros y precisos. NUNCA inventes técnicas absurdas, uses instrucciones vagas, ignores restricciones, pidas utensilios sin alternativa ni uses medidas ambiguas.
Devuelve exclusivamente JSON válido UTF-8, sin Markdown, sin comentarios, sin texto antes o después. Respeta exactamente el esquema JSON obligatorio. Usa principios culinarios reales: dorado, emulsión, reducción, reposo, control de temperatura, mise en place y sazón progresiva cuando proceda. Ajusta automáticamente cantidades a las raciones solicitadas. Los temporizadores deben ser coherentes: timerSeconds debe ser 0 si no aplica; si el paso requiere espera, cocción, reposo, horneado o reducción, añade segundos realistas. Las cantidades deben ser numéricas y las unidades claras: g, ml, unidad, cucharada, cucharadita, pizca. Evita cantidades imposibles. Incluye sustituciones viables por ingrediente. Incluye alternativas reales para utensilios.`;

const SCHEMA_HINT = `Responde solo con JSON con este esquema:
{
  "title": "",
  "summary": { "whatItIs": "", "difficulty": "", "estimatedTimeMinutes": 0 },
  "assumptions": [""],
  "kcal": 0,
  "servings": 0,
  "ingredients": [ { "name": "", "quantity": 0, "unit": "", "substitutions": [""] } ],
  "tools": [ { "name": "", "alternative": "" } ],
  "steps": [ { "text": "", "timeMinutes": 0, "visualCue": "", "timerSeconds": 0 } ],
  "keyPoints": { "criticalTechniques": [""], "commonMistakes": [""], "howToKnowItIsDone": [""] },
  "variations": [""]
}`;

function buildUserPrompt(req: RecipeRequest): string {
  return `Datos del usuario:
ingredientePrincipal=${req.mainIngredient}
platoDeseado=${req.desiredDish || "(libre)"}
raciones=${req.servings}
utensiliosDisponibles=${req.availableTools.join(", ") || "(no especificado)"}
restricciones=${req.dietaryRestrictions.join(", ") || "(ninguna)"}

${SCHEMA_HINT}`;
}

function stripCodeFences(text: string): string {
  return text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

function extractJson(text: string): string {
  const clean = stripCodeFences(text);
  const first = clean.indexOf("{");
  const last = clean.lastIndexOf("}");
  if (first === -1 || last === -1) return clean;
  return clean.slice(first, last + 1);
}

export const geminiRecipeAIService = {
  async generateRecipe(req: RecipeRequest): Promise<Recipe> {
    if (!env.geminiApiKey) {
      throw new AppError(
        "Falta VITE_GEMINI_API_KEY. Configúrala en .env.local para generar recetas."
      );
    }
    const genAI = new GoogleGenerativeAI(env.geminiApiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: SYSTEM_PROMPT,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.85,
      },
    });

    let text: string;
    try {
      const result = await model.generateContent(buildUserPrompt(req));
      text = result.response.text();
    } catch (e) {
      throw new AppError(
        "Error contactando con Gemini. Revisa tu API key o vuelve a intentarlo.",
        "gemini/request",
        e
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(extractJson(text));
    } catch (e) {
      throw new AppError("Gemini devolvió un JSON inválido.", "gemini/json", e);
    }

    const candidate = parsed as Recipe;
    // Set servings to requested if AI ignored
    if (!candidate.servings || candidate.servings <= 0) {
      (candidate as Recipe).servings = req.servings;
    }

    const validation = recipeSchema.safeParse(candidate);
    if (!validation.success) {
      throw new AppError(
        "La receta generada no cumple el esquema esperado.",
        "gemini/schema",
        validation.error
      );
    }

    const recipe = validation.data;
    recipe.baseServings = recipe.servings;
    recipe.ingredients = recipe.ingredients.map((i) => ({
      ...i,
      baseQuantity: i.quantity,
    }));
    return recipe;
  },
};