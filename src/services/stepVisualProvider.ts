import { VisualElement } from "@/models/visualElement";

export interface IStepVisualProvider {
  resolveVisuals(
    stepText: string,
    ingredients: string[],
    language: string,
    signal?: AbortSignal,
  ): Promise<VisualElement[]>;
}
