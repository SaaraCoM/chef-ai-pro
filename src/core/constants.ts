export const APP_NAME = "NotCooked";
export const APP_TAGLINE = "Recetas inteligentes con IA";

/** Freemium limits applied to users on the "free" plan. */
export const FREE_LIMITS = {
  dailyRecipes: 5,
  savedRecipes: 5,
} as const;

export const DIETARY_PRESETS = [
  "Sin gluten",
  "Sin lactosa",
  "Vegetariano",
  "Vegano",
  "Sin frutos secos",
  "Bajo en sodio",
  "Bajo en azúcar",
  "Keto",
  "Sin huevo",
  "Sin soja",
  "Sin marisco",
  "Sin pescado",
  "Sin cerdo",
  "Sin alcohol",
  "Halal",
  "Kosher",
  "Paleo",
  "Mediterránea",
  "Bajo en carbohidratos",
  "Sin picante",
] as const;

export const COMMON_TOOLS = [
  "Sartén",
  "Olla",
  "Vitrocerámica",
  "Horno",
  "Microondas",
  "Batidora",
  "Licuadora",
  "Procesador de alimentos",
  "Tabla de cortar",
  "Cuchillo",
  "Bol",
  "Báscula",
  "Air fryer",
] as const;

export type DietaryPreset = typeof DIETARY_PRESETS[number];
export type KitchenToolName = typeof COMMON_TOOLS[number];