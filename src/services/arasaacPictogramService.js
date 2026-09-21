
import { requestStepVisuals } from "./stepVisualService";
export class ArasaacPictogramService  {
  resolveVisuals(stepText, ingredients, language, signal) {
    return requestStepVisuals("pictograms", stepText, ingredients, language, signal);
  }
}
export const arasaacPictogramService = new ArasaacPictogramService();
