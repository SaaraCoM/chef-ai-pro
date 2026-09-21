
import { requestStepVisuals } from "./stepVisualService";
export class StockImageService  {
  resolveVisuals(stepText, ingredients, language, signal) {
    return requestStepVisuals("photos", stepText, ingredients, language, signal);
  }
}
export const stockImageService = new StockImageService();
