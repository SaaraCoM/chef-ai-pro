
import { arasaacPictogramService } from "./arasaacPictogramService";
import { stockImageService } from "./stockImageService";


export class CookModeVisualAdapter {
  
  

  constructor(
    arasaacProvider = arasaacPictogramService,
    stockProvider = stockImageService
  ) {
    this.arasaacProvider = arasaacProvider;
    this.stockProvider = stockProvider;
  }

   async getVisualsForStep(
    stepText,
    ingredients,
    language,
    hasFunctionalDiversity,
    signal,
  ) {
    if (hasFunctionalDiversity) {
      return await this.arasaacProvider.resolveVisuals(stepText, ingredients, language, signal);
    }
    return await this.stockProvider.resolveVisuals(stepText, ingredients, language, signal);
  }
}

export const cookModeVisualAdapter = new CookModeVisualAdapter();
