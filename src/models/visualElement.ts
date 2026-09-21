export type VisualElementType = "pictogram" | "photo";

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
