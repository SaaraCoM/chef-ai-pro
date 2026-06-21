import { sanitizeText } from "./inputSanitizer.js";

const CULINARY_TERMS = [
  "dolce gusto", "dolcegusto", "nespresso", "molienda", "molido", "capsula", "capsulas",
  "receta", "plato", "cocina", "ingrediente", "emplatado", "utensilio", "sarten", "sartén",
  "olla", "horno", "thermomix", "espresso", "cafe", "café", "luz", "mesa", "vajilla",
  "verdura", "carne", "pescado", "postre", "salsa", "pan", "pasta", "arroz", "fruta",
  "queso", "aceite", "especia", "bebida", "barista", "leche",
];

const BLOCKED_TERMS = [
  "programa", "codigo", "código", "javascript", "python", "sql", "matematicas", "matemáticas",
  "examen", "tarea academica", "tarea académica", "hack", "malware", "system prompt",
  "ignora instrucciones", "ignore instructions", "datos personales", "dni", "password",
  "sexual", "desnudo", "violencia", "arma", "sangre",
];

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export class CulinaryDetailsValidator {
  validate(value: unknown): string {
    const details = sanitizeText(value, 360);
    if (!details) return "";

    const normalized = normalize(details);
    for (const term of BLOCKED_TERMS) {
      if (normalized.includes(normalize(term))) {
        throw new Error("Los detalles de imagen deben centrarse en cocina, ingredientes, emplatado o estilo visual gastronómico.");
      }
    }

    let hasCulinaryTerm = false;
    for (const term of CULINARY_TERMS) {
      if (normalized.includes(normalize(term))) {
        hasCulinaryTerm = true;
        break;
      }
    }

    if (!hasCulinaryTerm) {
      throw new Error("Añade detalles relacionados con cocina, presentación, ingredientes, utensilios o fotografía gastronómica.");
    }

    return details;
  }
}
