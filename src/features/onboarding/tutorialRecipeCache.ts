import { recipeSchema, type Recipe } from "@/models/recipe";

const TUTORIAL_RECIPE_CACHE_KEY = "notcooked-tutorial-recipe-cache-v1";

const arrozConPolloTutorialRecipe: Recipe = {
  id: "tutorial-arroz-con-pollo",
  title: "Arroz con pollo fácil",
  summary: {
    whatItIs: "Un arroz con pollo sencillo, económico y pensado para aprender el flujo completo de NotCooked.",
    difficulty: "Fácil",
    estimatedTimeMinutes: 35,
  },
  assumptions: [
    "Usas una sartén amplia u olla baja.",
    "El caldo puede ser casero, de brick o agua con una pizca de sal.",
  ],
  kcal: 560,
  servings: 2,
  baseServings: 2,
  ingredients: [
    { name: "Arroz redondo", quantity: 180, unit: "g", substitutions: ["Arroz largo"], budgetSubstitutions: ["Arroz marca blanca"], baseQuantity: 180 },
    { name: "Contramuslo de pollo deshuesado", quantity: 250, unit: "g", substitutions: ["Pechuga de pollo", "Pavo"], budgetSubstitutions: ["Muslos de pollo troceados"], baseQuantity: 250 },
    { name: "Pimiento rojo", quantity: 0.5, unit: "unidad", substitutions: ["Pimiento verde"], budgetSubstitutions: ["Verdura congelada para sofrito"], baseQuantity: 0.5 },
    { name: "Cebolla", quantity: 0.5, unit: "unidad", substitutions: ["Puerro"], budgetSubstitutions: ["Cebolla congelada"], baseQuantity: 0.5 },
    { name: "Tomate triturado", quantity: 120, unit: "g", substitutions: ["Tomate rallado"], budgetSubstitutions: ["Tomate de lata"], baseQuantity: 120 },
    { name: "Caldo de pollo", quantity: 520, unit: "ml", substitutions: ["Agua"], budgetSubstitutions: ["Agua con media pastilla de caldo"], baseQuantity: 520 },
    { name: "Aceite de oliva", quantity: 1, unit: "cda", substitutions: ["Aceite de girasol"], budgetSubstitutions: ["Aceite de girasol"], baseQuantity: 1 },
    { name: "Sal", quantity: 1, unit: "pizca", substitutions: [], budgetSubstitutions: [], baseQuantity: 1 },
  ],
  tools: [
    { name: "Sartén amplia", alternative: "Olla baja" },
    { name: "Cuchillo", alternative: "Tijeras de cocina para el pollo" },
    { name: "Tabla de cortar", alternative: "Plato grande estable" },
    { name: "Cuchara de madera", alternative: "Espátula" },
  ],
  steps: [
    {
      title: "Corta y sala el pollo",
      instruction: "Corta el pollo en trozos de bocado, añade una pizca de sal y deja todo preparado antes de encender el fuego.",
      text: "Corta el pollo en trozos de bocado, añade una pizca de sal y deja todo preparado antes de encender el fuego.",
      timeMinutes: 5,
      timerSeconds: 300,
      visualCue: "Los trozos tienen tamaño parecido y no quedan piezas muy grandes.",
      stepIngredients: ["Contramuslo de pollo deshuesado", "Sal"],
      beginnerTip: "Seca el pollo con papel si está húmedo para que se dore mejor.",
      commonMistake: "Cortar trozos demasiado grandes hace que el pollo tarde más y el arroz se pase.",
      visualReference: "Trozos pequeños y regulares, como dados grandes.",
    },
    {
      title: "Dora el pollo",
      instruction: "Calienta el aceite a fuego medio-alto y dora el pollo 4 minutos, moviéndolo solo lo justo para que coja color.",
      text: "Calienta el aceite a fuego medio-alto y dora el pollo 4 minutos, moviéndolo solo lo justo para que coja color.",
      timeMinutes: 4,
      timerSeconds: 240,
      visualCue: "El pollo tiene zonas doradas por fuera, aunque no esté totalmente hecho por dentro.",
      stepIngredients: ["Aceite de oliva", "Contramuslo de pollo deshuesado"],
      beginnerTip: "Si no oyes chisporroteo suave, sube un poco el fuego.",
      commonMistake: "Remover sin parar impide que el pollo se dore.",
      visualReference: "Superficie dorada clara, no quemada.",
    },
    {
      title: "Haz el sofrito",
      instruction: "Añade cebolla y pimiento, baja a fuego medio y cocina 6 minutos hasta que estén más blandos y brillantes.",
      text: "Añade cebolla y pimiento, baja a fuego medio y cocina 6 minutos hasta que estén más blandos y brillantes.",
      timeMinutes: 6,
      timerSeconds: 360,
      visualCue: "La cebolla se ve translúcida y el pimiento pierde rigidez.",
      stepIngredients: ["Cebolla", "Pimiento rojo"],
      beginnerTip: "Si se pega, añade una cucharada de agua y rasca el fondo con suavidad.",
      commonMistake: "Fuego demasiado alto quema la cebolla antes de ablandarla.",
      visualReference: "Verdura suave, brillante y sin bordes negros.",
    },
    {
      title: "Añade tomate y arroz",
      instruction: "Incorpora el tomate, cocina 2 minutos y mezcla el arroz durante 1 minuto para que se impregne del sofrito.",
      text: "Incorpora el tomate, cocina 2 minutos y mezcla el arroz durante 1 minuto para que se impregne del sofrito.",
      timeMinutes: 3,
      timerSeconds: 180,
      visualCue: "El arroz queda teñido por el sofrito y el tomate huele menos ácido.",
      stepIngredients: ["Tomate triturado", "Arroz redondo"],
      beginnerTip: "Este paso da sabor al arroz antes de añadir el caldo.",
      commonMistake: "Añadir el caldo justo después del tomate deja el sofrito más crudo.",
      visualReference: "Granos cubiertos de salsa rojiza.",
    },
    {
      title: "Cuece el arroz",
      instruction: "Añade el caldo caliente, remueve una vez, baja a fuego medio-suave y cocina 16 minutos sin remover.",
      text: "Añade el caldo caliente, remueve una vez, baja a fuego medio-suave y cocina 16 minutos sin remover.",
      timeMinutes: 16,
      timerSeconds: 960,
      visualCue: "El líquido casi desaparece y el arroz está tierno pero aún mantiene forma.",
      stepIngredients: ["Caldo de pollo", "Arroz redondo"],
      beginnerTip: "No remover ayuda a que el arroz no suelte demasiado almidón.",
      commonMistake: "Subir mucho el fuego evapora el caldo antes de que el arroz se cocine.",
      visualReference: "Superficie húmeda con pequeños huecos de vapor.",
    },
    {
      title: "Reposa y sirve",
      instruction: "Apaga el fuego, tapa 5 minutos y sirve cuando el arroz haya terminado de absorber el caldo.",
      text: "Apaga el fuego, tapa 5 minutos y sirve cuando el arroz haya terminado de absorber el caldo.",
      timeMinutes: 5,
      timerSeconds: 300,
      visualCue: "El arroz está jugoso, sin charcos de caldo en el fondo.",
      stepIngredients: [],
      beginnerTip: "El reposo termina de asentar el arroz sin seguir removiendo.",
      commonMistake: "Servirlo inmediatamente puede dejar el centro algo duro.",
      visualReference: "Arroz suelto y jugoso con pollo repartido.",
    },
  ],
  keyPoints: {
    criticalTechniques: ["Dorar el pollo antes del arroz", "Cocer sin remover al final", "Reposar antes de servir"],
    commonMistakes: ["Fuego demasiado alto", "Remover el arroz durante la cocción", "Usar trozos de pollo muy grandes"],
    howToKnowItIsDone: ["El arroz está tierno", "No queda caldo líquido en el fondo", "El pollo está blanco y jugoso por dentro"],
  },
  nutritionAnalysis: {
    perServing: {
      kcal: 560,
      proteinGrams: 32,
      carbsGrams: 68,
      fatGrams: 17,
      fiberGrams: 4,
      sugarGrams: 6,
      sodiumMilligrams: 690,
    },
    total: {
      kcal: 1120,
      proteinGrams: 64,
      carbsGrams: 136,
      fatGrams: 34,
      fiberGrams: 8,
      sugarGrams: 12,
      sodiumMilligrams: 1380,
    },
    healthScore: 78,
    macroBalance: "Plato completo con carbohidrato principal, proteína y verduras de apoyo.",
    highlights: ["Buena cantidad de proteína", "Ingredientes baratos y fáciles de encontrar", "Técnica base reutilizable"],
    cautions: ["La sal depende del caldo usado", "El arroz puede pasarse si se cuece demasiado"],
    stepInsights: [],
    disclaimer: "Valores estimados para tutorial; pueden variar según marcas y cantidades exactas.",
  },
  budget: {
    estimatedTotalEuros: 4.2,
    estimatedPerServingEuros: 2.1,
    confidence: "Estimación orientativa",
    savingTips: ["Usa pollo en oferta", "Compra arroz marca blanca", "Aprovecha verduras congeladas de sofrito"],
  },
  studentShopping: {
    buyOnlyIfMissing: ["Arroz", "Pollo", "Tomate triturado"],
    pantryBasics: ["Aceite", "Sal", "Caldo o pastilla de caldo"],
    cheapSwaps: ["Pimiento fresco por sofrito congelado", "Caldo por agua con pastilla"],
  },
  beginnerGuide: {
    level: "Nivel cero",
    techniques: ["Dorar", "Sofreír", "Cocer arroz por absorción"],
    safetyWarnings: ["Lava manos y tabla después de tocar pollo crudo", "Comprueba que el pollo no queda rosado por dentro"],
    weeklyCheapMenuIdeas: [],
  },
  variations: ["Con guisantes al final", "Con curry suave", "Con arroz integral ajustando el tiempo"],
  imageUrl: "",
  source: "manual",
  tags: ["tutorial", "arroz", "pollo", "principiante"],
  createdAt: 0,
  updatedAt: 0,
};

export const tutorialRecipeCache = {
  getArrozConPollo(): Recipe {
    const cached = this.readCache();
    if (cached) return cached;

    const recipe = recipeSchema.parse(arrozConPolloTutorialRecipe);
    this.writeCache(recipe);
    return recipe;
  },

  readCache(): Recipe | null {
    try {
      const raw = localStorage.getItem(TUTORIAL_RECIPE_CACHE_KEY);
      if (!raw) return null;
      return recipeSchema.parse(JSON.parse(raw));
    } catch {
      localStorage.removeItem(TUTORIAL_RECIPE_CACHE_KEY);
      return null;
    }
  },

  writeCache(recipe: Recipe): void {
    localStorage.setItem(TUTORIAL_RECIPE_CACHE_KEY, JSON.stringify(recipe));
  },
};
