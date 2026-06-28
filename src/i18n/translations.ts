import type { AppLanguage } from "@/services/languageService";

export const translations = {
  en: {
    "nav.home": "Home",
    "nav.generate": "Generate",
    "nav.fridge": "Fridge",
    "nav.recipes": "My recipes",
    "nav.planner": "Planner",
    "nav.batch": "Batch",
    "nav.shopping": "Shopping",
    "nav.import": "Import",
    "nav.profile": "Profile",
    "nav.logout": "Log out",
    "nav.recipesAria": "Open my saved recipes",
    "profile.languageTitle": "Language",
    "profile.languageDescription": "NotCooked uses this language for the interface and AI recipes.",
    "profile.languageLabel": "Preferred language",
    "profile.english": "English",
    "profile.spanish": "Spanish",
  },
  es: {
    "nav.home": "Inicio",
    "nav.generate": "Generar",
    "nav.fridge": "Nevera",
    "nav.recipes": "Mis recetas",
    "nav.planner": "Planner",
    "nav.batch": "Batch",
    "nav.shopping": "Compra",
    "nav.import": "Importar",
    "nav.profile": "Perfil",
    "nav.logout": "Salir",
    "nav.recipesAria": "Abrir mis recetas guardadas",
    "profile.languageTitle": "Idioma",
    "profile.languageDescription": "NotCooked usa este idioma para la interfaz y las recetas generadas por IA.",
    "profile.languageLabel": "Idioma preferido",
    "profile.english": "Inglés",
    "profile.spanish": "Español",
  },
} as const satisfies Record<AppLanguage, Record<string, string>>;

export type TranslationKey = keyof typeof translations.en;
