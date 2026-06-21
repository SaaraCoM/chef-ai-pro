const TOOL_ALIASES: Array<{ canonical: string; aliases: string[] }> = [
  {
    canonical: "Thermomix",
    aliases: [
      "thermomix",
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

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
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
