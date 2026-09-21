


class RecipeTimingService {constructor() { RecipeTimingService.prototype.__init.call(this); }
    __init() {this.timerKeywords = [
    "espera", "esperar", "deja", "dejar", "reposa", "reposar", "descansa", "descansar",
    "hornea", "hornear", "cocina", "cocinar", "cuece", "cocer", "hierve", "hervir",
    "dora", "dorar", "saltea", "saltear", "sofrie", "sofreir", "sofríe", "sofreír",
    "frie", "freir", "fríe", "freír", "asa", "asar", "reduce", "reducir",
    "infusiona", "infusionar", "marina", "marinar", "hidrata", "hidratar",
    "enfria", "enfriar", "enfría", "refrigera", "refrigerar", "congela", "congelar",
    "fermenta", "fermentar", "leva", "levar", "precalienta", "precalentar",
    "durante",
  ]}

  normalizeRecipe(recipe) {
    return {
      ...recipe,
      steps: recipe.steps.map((step) => this.normalizeStep(step)),
    };
  }

   normalizeStep(step) {
    const currentTimer = this.readNonNegativeNumber(step.timerSeconds);
    const currentMinutes = this.readNonNegativeNumber(step.timeMinutes);
    const inferredSeconds = this.inferSeconds(step.text, currentMinutes);
    const timerSeconds = Math.max(currentTimer, inferredSeconds);

    return {
      ...step,
      timerSeconds,
      timeMinutes: currentMinutes <= 0 && timerSeconds > 0
        ? Math.max(1, Math.round(timerSeconds / 60))
        : step.timeMinutes,
    };
  }

   inferSeconds(text, timeMinutes) {
    if (!this.needsTimer(text)) return 0;
    const secondsFromText = this.parseDurationSeconds(text);
    if (secondsFromText > 0) return secondsFromText;
    if (timeMinutes > 0) return Math.round(timeMinutes * 60);
    return 0;
  }

   needsTimer(text) {
    const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    for (const keyword of this.timerKeywords) {
      const cleanKeyword = keyword.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (normalized.includes(cleanKeyword)) return true;
    }
    return false;
  }

   parseDurationSeconds(text) {
    const normalized = text.toLowerCase().replace(",", ".");
    const range = normalized.match(/(\d+(?:\.\d+)?)\s*(?:-|a|–)\s*(\d+(?:\.\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h)\b/);
    if (range) return this.toSeconds(Number(range[2]), range[3]);

    const single = normalized.match(/(\d+(?:\.\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h)\b/);
    if (single) return this.toSeconds(Number(single[1]), single[2]);

    return 0;
  }

   toSeconds(value, unit) {
    if (!Number.isFinite(value) || value <= 0) return 0;
    if (unit.startsWith("hora") || unit === "h") return Math.round(value * 3600);
    if (unit.startsWith("seg") || unit === "s") return Math.round(value);
    return Math.round(value * 60);
  }

   readNonNegativeNumber(value) {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
  }
}

export const recipeTimingService = new RecipeTimingService();
