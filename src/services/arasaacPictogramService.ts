import type { IStepVisualProvider } from "./stepVisualProvider";
import { requestStepVisuals } from "./stepVisualService";
export class ArasaacPictogramService implements IStepVisualProvider {
  resolveVisuals(stepText: string, ingredients: string[], language: string, signal?: AbortSignal) {
    return requestStepVisuals("pictograms", stepText, ingredients, language, signal);
  }
}
export const arasaacPictogramService = new ArasaacPictogramService();
