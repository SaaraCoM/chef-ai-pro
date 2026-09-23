export type VisualElementType = "pictogram" | "photo";

export function isArasaacPictogram(visual: VisualElement): boolean {
  if (visual.type !== "pictogram") return false;
  try {
    const url = new URL(visual.url);
    return url.protocol === "https:" && url.hostname === "static.arasaac.org";
  } catch {
    return false;
  }
}

export class VisualElement {
  public readonly id: string;
  public readonly url: string;
  public readonly altText: string;
  public readonly type: VisualElementType;
  public readonly orderIndex: number;
  public readonly attribution?: { author: string; sourceUrl: string; licenseUrl?: string };

  constructor(
    id: string,
    url: string,
    altText: string,
    type: VisualElementType,
    orderIndex: number
  ) {
    this.id = id;
    this.url = url;
    this.altText = altText;
    this.type = type;
    this.orderIndex = orderIndex;
  }
}
