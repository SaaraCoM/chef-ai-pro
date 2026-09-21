import type { IStepVisualProvider } from "./stepVisualProvider";
import { requestStepVisuals } from "./stepVisualService";
export class StockImageService implements IStepVisualProvider {
  resolveVisuals(stepText: string, ingredients: string[], language: string, signal?: AbortSignal) {
    return requestStepVisuals("photos", stepText, ingredients, language, signal);
  }
}
export const stockImageService = new StockImageService();
