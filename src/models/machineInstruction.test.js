import { describe, expect, it } from "vitest";
import { normalizeMachineInstructions } from "./machineInstruction";

describe("normalizeMachineInstructions", () => {
  it("accepts a missing machine instruction list", () => {
    expect(normalizeMachineInstructions(undefined)).toEqual([]);
  });

  it("normalizes complete coffee extraction data", () => {
    const instructions = normalizeMachineInstructions([
      {
        type: "cafetera_universal",
        applies_to_step: 2,
        data: {
          tipo_extraccion: "espresso",
          cafe_gramos: 18,
          molienda: "fina",
          agua_ml: 36,
          ratio: "1:2",
          tiempo_extraccion_segundos: "25-30",
          temperatura_c: "90-94",
          presion_bar: 9,
          resultado_esperado: "crema estable",
          senales_correctas: "flujo fino y continuo",
        },
      },
    ]);

    expect(instructions[0]).toMatchObject({
      type: "cafetera_universal",
      appliesToStep: 2,
      data: {
        tipoExtraccion: "espresso",
        cafeGramos: "18",
        aguaMl: "36",
        warnings: [],
      },
    });
  });

  it("keeps incomplete coffee data but adds warnings", () => {
    const [instruction] = normalizeMachineInstructions([
      { widget: "cafetera_universal", appliesToStep: 1, data: { tipoExtraccion: "lungo" } },
    ]);

    expect(instruction.type).toBe("cafetera_universal");
    expect(instruction.data.warnings).toContain("Faltan los gramos de cafe.");
    expect(instruction.data.warnings).toContain("Falta el nivel de molienda.");
  });

  it("keeps incomplete Thermomix data but adds warnings", () => {
    const [instruction] = normalizeMachineInstructions([
      { type: "thermomix", applies_to_step: 3, data: { accion: "sofrito", tiempo: "7 min" } },
    ]);

    expect(instruction).toMatchObject({
      type: "thermomix",
      appliesToStep: 3,
      data: {
        accion: "sofrito",
        tiempo: "7 min",
      },
    });
    expect(instruction.data.warnings).toContain("Falta la temperatura del paso Thermomix.");
    expect(instruction.data.warnings).toContain("Falta la velocidad del paso Thermomix.");
  });
});
