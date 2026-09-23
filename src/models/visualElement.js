 

export function isArasaacPictogram(visual) {
  if (visual.type !== "pictogram") return false;
  try {
    const url = new URL(visual.url);
    return url.protocol === "https:" && url.hostname === "static.arasaac.org";
  } catch (e) {
    return false;
  }
}

export class VisualElement {
  
  
  
  
  
  

  constructor(
    id,
    url,
    altText,
    type,
    orderIndex
  ) {
    this.id = id;
    this.url = url;
    this.altText = altText;
    this.type = type;
    this.orderIndex = orderIndex;
  }
}
