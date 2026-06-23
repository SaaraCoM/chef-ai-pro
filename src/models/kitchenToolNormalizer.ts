const TOOL_ALIASES: Array<{ canonical: string; aliases: string[] }> = [
  {
    canonical: "Cafetera universal",
    aliases: [
      "cafetera universal",
      "maquina cafe universal",
      "maquina de cafe universal",
      "maquina cafetera universal",
    ],
  },
  {
    canonical: "Thermomix",
    aliases: [
      "thermomix",
      "thermomix tm5",
      "thermomix tm6",
      "robot thermomix",
      "tm5",
      "tm 5",
      "tm6",
      "tm 6",
      "tm31",
      "tm 31",
      "robot de cocina",
      "robot cocina",
      "procesador de alimentos",
      "procesadora de alimentos",
      "procesador",
    ],
  },
  {
    canonical: "Máquina espresso",
    aliases: [
      "maquina espresso",
      "máquina espresso",
      "cafetera espresso",
      "espresso",
      "cafetera express",
      "maquina de cafe",
      "máquina de café",
    ],
  },
  {
    canonical: "Cafetera Dolce Gusto",
    aliases: [
      "dolce gusto",
      "dolcegusto",
      "cafetera dolce gusto",
      "cafetera dolcegusto",
      "maquina dolce gusto",
      "máquina dolce gusto",
      "capsulas dolce gusto",
      "cápsulas dolce gusto",
      "cafetera de capsulas",
      "cafetera de cápsulas",
      "capsulas",
      "cápsulas",
      "nespresso",
      "cafetera nespresso",
      "capsulas nespresso",
      "cápsulas nespresso",
    ],
  },
];

export function normalizeKitchenToolKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeKey(value: string): string {
  return normalizeKitchenToolKey(value);
}

export function normalizeKitchenToolName(value: string): string {
  const key = normalizeKey(value);
  for (const group of TOOL_ALIASES) {
    for (const alias of group.aliases) {
      if (key === normalizeKey(alias)) return group.canonical;
    }
  }
  return value;
}

export function normalizeKitchenToolList(values: string[]): string[] {
  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const value of values) {
    const tool = normalizeKitchenToolName(value);
    const key = normalizeKey(tool);
    if (!tool || seen.has(key)) continue;
    seen.add(key);
    normalized.push(tool);
  }

  const hasEspresso = normalized.some((tool) => normalizeKey(tool) === "maquina espresso");
  const hasDolceGusto = normalized.some((tool) => normalizeKey(tool) === "cafetera dolce gusto");
  if (!hasEspresso || !hasDolceGusto) return normalized;

  const result = normalized.filter((tool) => {
    const key = normalizeKey(tool);
    return key !== "maquina espresso" && key !== "cafetera dolce gusto";
  });
  if (!result.some((tool) => normalizeKey(tool) === "cafetera universal")) {
    result.push("Cafetera universal");
  }
  return result;
}

export function hasThermomixTool(values: string[]): boolean {
  return values.some((value) => normalizeKey(normalizeKitchenToolName(value)) === "thermomix");
}
