import type { AppLanguage } from "@/models/language";

export const translations = {
  en: {
    "nav.home": "Home", "nav.generate": "Generate", "nav.fridge": "Fridge", "nav.recipes": "My recipes",
    "nav.planner": "Planner", "nav.shopping": "Shopping", "nav.import": "Import", "nav.batchCooking": "Batch Cooking",
    "nav.profile": "Profile", "nav.logout": "Log out", "nav.recipesAria": "Open my saved recipes",
    "profile.languageTitle": "Language", "profile.languageDescription": "NotCooked uses this language for the interface and AI recipes.",
    "profile.languageLabel": "Preferred language", "register.languageQuestion": "What language do you prefer?",
    "cooking.level.nivel_cero": "I am just starting", "cooking.level.principiante": "I can manage", "cooking.level.intermedio": "I can cook",
  },
  es: {
    "nav.home": "Inicio", "nav.generate": "Generar", "nav.fridge": "Nevera", "nav.recipes": "Mis recetas",
    "nav.planner": "Planificador", "nav.shopping": "Compra", "nav.import": "Importar", "nav.batchCooking": "Batch Cooking",
    "nav.profile": "Perfil", "nav.logout": "Salir", "nav.recipesAria": "Abrir mis recetas guardadas",
    "profile.languageTitle": "Idioma", "profile.languageDescription": "NotCooked usa este idioma para la interfaz y las recetas generadas por IA.",
    "profile.languageLabel": "Idioma preferido", "register.languageQuestion": "¿Qué idioma prefieres?",
    "cooking.level.nivel_cero": "Estoy empezando", "cooking.level.principiante": "Me defiendo", "cooking.level.intermedio": "Sé cocinar",
  },
  de: {
    "nav.home": "Start", "nav.generate": "Erstellen", "nav.fridge": "Kühlschrank", "nav.recipes": "Meine Rezepte",
    "nav.planner": "Planer", "nav.shopping": "Einkauf", "nav.import": "Importieren", "nav.batchCooking": "Batch Cooking",
    "nav.profile": "Profil", "nav.logout": "Abmelden", "nav.recipesAria": "Meine gespeicherten Rezepte öffnen",
    "profile.languageTitle": "Sprache", "profile.languageDescription": "NotCooked verwendet diese Sprache für die Oberfläche und KI-Rezepte.",
    "profile.languageLabel": "Bevorzugte Sprache", "register.languageQuestion": "Welche Sprache bevorzugst du?",
    "cooking.level.nivel_cero": "Ich fange gerade an", "cooking.level.principiante": "Ich komme zurecht", "cooking.level.intermedio": "Ich kann kochen",
  },
  it: {
    "nav.home": "Home", "nav.generate": "Genera", "nav.fridge": "Frigorifero", "nav.recipes": "Le mie ricette",
    "nav.planner": "Pianificatore", "nav.shopping": "Spesa", "nav.import": "Importa", "nav.batchCooking": "Batch Cooking",
    "nav.profile": "Profilo", "nav.logout": "Esci", "nav.recipesAria": "Apri le mie ricette salvate",
    "profile.languageTitle": "Lingua", "profile.languageDescription": "NotCooked usa questa lingua per l'interfaccia e le ricette IA.",
    "profile.languageLabel": "Lingua preferita", "register.languageQuestion": "Quale lingua preferisci?",
    "cooking.level.nivel_cero": "Sto iniziando", "cooking.level.principiante": "Me la cavo", "cooking.level.intermedio": "So cucinare",
  },
  fr: {
    "nav.home": "Accueil", "nav.generate": "Générer", "nav.fridge": "Frigo", "nav.recipes": "Mes recettes",
    "nav.planner": "Planificateur", "nav.shopping": "Courses", "nav.import": "Importer", "nav.batchCooking": "Batch Cooking",
    "nav.profile": "Profil", "nav.logout": "Déconnexion", "nav.recipesAria": "Ouvrir mes recettes enregistrées",
    "profile.languageTitle": "Langue", "profile.languageDescription": "NotCooked utilise cette langue pour l'interface et les recettes IA.",
    "profile.languageLabel": "Langue préférée", "register.languageQuestion": "Quelle langue préférez-vous ?",
    "cooking.level.nivel_cero": "Je débute", "cooking.level.principiante": "Je me débrouille", "cooking.level.intermedio": "Je sais cuisiner",
  },
  pt: {
    "nav.home": "Início", "nav.generate": "Gerar", "nav.fridge": "Frigorífico", "nav.recipes": "As minhas receitas",
    "nav.planner": "Planeador", "nav.shopping": "Compras", "nav.import": "Importar", "nav.batchCooking": "Batch Cooking",
    "nav.profile": "Perfil", "nav.logout": "Sair", "nav.recipesAria": "Abrir as minhas receitas guardadas",
    "profile.languageTitle": "Idioma", "profile.languageDescription": "O NotCooked usa este idioma na interface e nas receitas de IA.",
    "profile.languageLabel": "Idioma preferido", "register.languageQuestion": "Que idioma prefere?",
    "cooking.level.nivel_cero": "Estou a começar", "cooking.level.principiante": "Desenrasco-me", "cooking.level.intermedio": "Sei cozinhar",
  },
} as const satisfies Record<AppLanguage, Record<string, string>>;

export type TranslationKey = keyof typeof translations.en;
