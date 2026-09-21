import { IStepVisualProvider } from "./stepVisualProvider";
import { arasaacPictogramService } from "./arasaacPictogramService";
import { stockImageService } from "./stockImageService";
import { VisualElement } from "@/models/visualElement";

export class CookModeVisualAdapter {
  private readonly arasaacProvider: IStepVisualProvider;
  private readonly stockProvider: IStepVisualProvider;

  constructor(
    arasaacProvider: IStepVisualProvider = arasaacPictogramService,
    stockProvider: IStepVisualProvider = stockImageService
  ) {
    this.arasaacProvider = arasaacProvider;
    this.stockProvider = stockProvider;
  }

  public async getVisualsForStep(
    stepText: string,
    ingredients: string[],
    language: string,
    hasFunctionalDiversity: boolean,
    signal?: AbortSignal,
  ): Promise<VisualElement[]> {
    if (hasFunctionalDiversity) {
      return await this.arasaacProvider.resolveVisuals(stepText, ingredients, language, signal);
    }
    return await this.stockProvider.resolveVisuals(stepText, ingredients, language, signal);
  }
}

export const cookModeVisualAdapter = new CookModeVisualAdapter();
