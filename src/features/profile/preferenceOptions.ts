import type { UserPreferences } from "@/models/appUser";

export const COOKING_LEVEL_OPTIONS: Array<{
  id: UserPreferences["cookingLevel"];
  label: string;
  description: string;
}> = [
  {
    id: "nivel_cero",
    label: "Estoy empezando",
    description: "Pasos muy guiados, señales visuales y errores comunes.",
  },
  {
    id: "principiante",
    label: "Me defiendo",
    description: "Recetas simples con recordatorios útiles.",
  },
  {
    id: "intermedio",
    label: "Sé cocinar",
    description: "Menos explicación básica y más control sobre técnica.",
  },
];

export const INTOLERANCE_OPTIONS = [
  "Gluten",
  "Lactosa",
  "Frutos secos",
  "Cacahuetes",
  "Huevo",
  "Soja",
  "Marisco",
  "Pescado",
  "Sésamo",
  "Mostaza",
  "Sulfitos",
  "Apio",
  "Altramuces",
  "Moluscos",
] as const;
