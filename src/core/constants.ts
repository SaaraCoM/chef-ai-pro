export const APP_NAME = "NotCooked";
export const APP_TAGLINE = "Easy cooking for everyone.";

/** Freemium limits applied to users on the "free" plan. */
export const FREE_LIMITS = {
  dailyRecipes: 10,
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
  "Horno",
  "Microondas",
  "Batidora",
  "Licuadora",
  "Thermomix",
  "Procesador de alimentos",
  "Robot de cocina",
  "Máquina espresso",
  "Cafetera Dolce Gusto",
  "Tabla de cortar",
  "Cuchillo",
  "Bol",
  "Báscula",
  "Air fryer",
] as const;

export type DietaryPreset = typeof DIETARY_PRESETS[number];
export type KitchenToolName = typeof COMMON_TOOLS[number];
