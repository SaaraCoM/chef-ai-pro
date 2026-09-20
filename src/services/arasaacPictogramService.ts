import { IStepVisualProvider } from "./stepVisualProvider";
import { VisualElement } from "@/models/visualElement";

interface ArasaacSearchResult {
  _id: number;
  keywords: Array<{ keyword: string }>;
}

export class ArasaacPictogramService implements IStepVisualProvider {
  private readonly baseUrl: string;
  private readonly cache: Map<string, number | null>;

  constructor(baseUrl: string = "https://api.arasaac.org/api") {
    this.baseUrl = baseUrl;
    this.cache = new Map<string, number | null>();
  }

  public async resolveVisuals(
    stepText: string,
    ingredients: string[],
    language: string
  ): Promise<VisualElement[]> {
    const locale = language === "es" ? "es" : "en";
    const termsToSearch = this.extractCookingTerms(stepText, ingredients);
    const visuals: VisualElement[] = [];

    for (let i = 0; i < termsToSearch.length; i = i + 1) {
      const term = termsToSearch[i];
      const pictogramId = await this.fetchPictogramId(term, locale);

      if (pictogramId !== null) {
        const imageUrl = `${this.baseUrl}/pictograms/${pictogramId}?download=false`;
        visuals.push(
          new VisualElement(
            `arasaac-${pictogramId}-${i}`,
            imageUrl,
            `Pictograma ARASAAC: ${term}`,
            "pictogram",
            i
          )
        );
      }
    }

    return visuals;
  }

  private extractCookingTerms(text: string, ingredients: string[]): string[] {
    const normalizedText = text.toLowerCase();
    const commonActions = [
      "cortar", "picar", "mezclar", "remover", "freír", "hervir", "hornear",
      "lavar", "pelar", "servir", "calentar", "añadir", "batir", "dorar",
      "cut", "chop", "mix", "stir", "fry", "boil", "bake", "wash", "peel", "serve", "heat", "add"
    ];

    const detectedTerms: string[] = [];

    for (let i = 0; i < commonActions.length; i = i + 1) {
      const action = commonActions[i];
      if (normalizedText.includes(action) && !detectedTerms.includes(action)) {
        detectedTerms.push(action);
      }
    }

    for (let i = 0; i < ingredients.length; i = i + 1) {
      const ingredient = ingredients[i].toLowerCase().trim();
      if (ingredient.length > 2 && normalizedText.includes(ingredient) && !detectedTerms.includes(ingredient)) {
        detectedTerms.push(ingredient);
      }
    }

    return detectedTerms.slice(0, 4);
  }

  private async fetchPictogramId(term: string, locale: string): Promise<number | null> {
    const cacheKey = `${locale}:${term}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey) ?? null;
    }

    try {
      const response = await fetch(
        `${this.baseUrl}/pictograms/${locale}/search/${encodeURIComponent(term)}`
      );

      if (!response.ok) {
        this.cache.set(cacheKey, null);
        return null;
      }

      const results: ArasaacSearchResult[] = await response.json();
      if (results && results.length > 0 && typeof results[0]._id === "number") {
        const id = results[0]._id;
        this.cache.set(cacheKey, id);
        return id;
      }

      this.cache.set(cacheKey, null);
      return null;
    } catch {
      this.cache.set(cacheKey, null);
      return null;
    }
  }
}

export const arasaacPictogramService = new ArasaacPictogramService();

