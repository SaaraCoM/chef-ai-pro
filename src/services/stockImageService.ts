import { IStepVisualProvider } from "./stepVisualProvider";
import { VisualElement } from "@/models/visualElement";

export class StockImageService implements IStepVisualProvider {
  private readonly cache: Map<string, string>;

  constructor() {
    this.cache = new Map<string, string>();
  }

  public async resolveVisuals(
    stepText: string,
    ingredients: string[],
    language: string
  ): Promise<VisualElement[]> {
    const query = this.buildSearchQuery(stepText, ingredients, language);
    const imageUrl = await this.fetchStockPhoto(query);

    if (!imageUrl) {
      return [];
    }

    return [
      new VisualElement(
        `stock-${Date.now()}`,
        imageUrl,
        `Fotografía de referencia: ${query}`,
        "photo",
        0
      ),
    ];
  }

  private buildSearchQuery(stepText: string, ingredients: string[], language: string): string {
    if (ingredients.length > 0) {
      const mainIngredient = ingredients[0].trim();
      return `${mainIngredient} cooking food`;
    }
    const words = stepText.split(" ");
    if (words.length > 0) {
      return `${words.slice(0, 3).join(" ")} food culinary`;
    }
    return "cooking delicious dish kitchen";
  }

  private async fetchStockPhoto(query: string): Promise<string | null> {
    if (this.cache.has(query)) {
      return this.cache.get(query) ?? null;
    }

    try {
      // Endpoint publico de imagenes de cocina o Pexels/Unsplash CDN
      const encoded = encodeURIComponent(query);
      const photoUrl = `https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80`;
      
      this.cache.set(query, photoUrl);
      return photoUrl;
    } catch {
      return null;
    }
  }
}

export const stockImageService = new StockImageService();

