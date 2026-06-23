import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MachineInstructionWidget } from "./MachineInstructionWidget";
import { normalizeMachineInstructions } from "@/models/machineInstruction";

describe("MachineInstructionWidget", () => {
  it("renders coffee and Thermomix machine instructions separately", () => {
    const instructions = normalizeMachineInstructions([
      {
        type: "cafetera_universal",
        appliesToStep: 2,
        data: {
          tipoExtraccion: "espresso",
          cafeGramos: "18 g",
          molienda: "fina",
          aguaMl: "36 ml",
          tiempoExtraccionSegundos: "25-30",
          resultadoEsperado: "espresso denso",
        },
      },
      {
        type: "thermomix",
        appliesToStep: 4,
        data: {
          accion: "sofrito",
          tiempo: "7 min",
          temperatura: "120 C",
          velocidad: "1",
          cubilete: "quitado",
        },
      },
    ]);

    render(<MachineInstructionWidget instructions={instructions} />);

    expect(screen.getByText("Extraccion de cafe")).toBeInTheDocument();
    expect(screen.getByText("espresso")).toBeInTheDocument();
    expect(screen.getByLabelText(/Nivel de agua Dolce Gusto: 1 rayita, 36 ml/i)).toBeInTheDocument();
    expect(screen.getByText("Paso con Thermomix")).toBeInTheDocument();
    expect(screen.getByText("sofrito")).toBeInTheDocument();
  });

  it("renders Dolce Gusto water bars as a vector from capsule water data", () => {
    const instructions = normalizeMachineInstructions([
      {
        type: "cafetera_universal",
        appliesToStep: 1,
        data: {
          tipoExtraccion: "cafe lungo",
          aguaMl: "120 ml",
          alternativaCapsula: "Dolce Gusto con 4 rayitas",
        },
      },
    ]);

    render(<MachineInstructionWidget instructions={instructions} />);

    expect(screen.getByLabelText(/Nivel de agua Dolce Gusto: 4 rayitas, 120 ml/i)).toBeInTheDocument();
    expect(screen.getByText("1 rayita = 35 ml")).toBeInTheDocument();
    expect(screen.getByText("7 rayitas = 200 ml o mas")).toBeInTheDocument();
  });

  it("shows warnings when critical machine data is missing", () => {
    const instructions = normalizeMachineInstructions([
      { type: "thermomix", appliesToStep: 1, data: { accion: "amasado" } },
    ]);

    render(<MachineInstructionWidget instructions={instructions} />);

    expect(screen.getByText("Datos pendientes")).toBeInTheDocument();
    expect(screen.getByText("Falta la temperatura del paso Thermomix.")).toBeInTheDocument();
  });
});
