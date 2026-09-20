import React, { useEffect, useState } from "react";
import { cookModeVisualAdapter } from "@/services/cookModeVisualAdapter";
import { VisualElement } from "@/models/visualElement";
import { Loader2 } from "lucide-react";

interface StepVisualDisplayProps {
  stepText: string;
  ingredients: string[];
  language: string;
  hasFunctionalDiversity: boolean;
}

export const StepVisualDisplay: React.FC<StepVisualDisplayProps> = ({
  stepText,
  ingredients,
  language,
  hasFunctionalDiversity,
}) => {
  const [visuals, setVisuals] = useState<VisualElement[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isCancelled = false;
    setLoading(true);

    cookModeVisualAdapter
      .getVisualsForStep(stepText, ingredients, language, hasFunctionalDiversity)
      .then((items) => {
        if (!isCancelled) {
          setVisuals(items);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!isCancelled) {
          setVisuals([]);
          setLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [stepText, ingredients, language, hasFunctionalDiversity]);

  if (loading) {
    return (
      <div className="flex h-28 w-full items-center justify-center rounded-2xl bg-muted/20 border border-border/40 my-3">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span className="sr-only">Cargando apoyos visuales...</span>
      </div>
    );
  }

  if (visuals.length === 0) {
    return null;
  }

  if (hasFunctionalDiversity) {
    return (
      <div
        className="my-4 rounded-2xl border-2 border-primary/30 bg-card p-4 shadow-sm"
        aria-label="Secuencia de pictogramas adaptada para este paso"
        role="region"
      >
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            Paso adaptado (Pictogramas ARASAAC)
          </span>
          <span className="text-[11px] text-muted-foreground font-medium">
            Accesibilidad cognitiva
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {visuals.map((item, index) => (
            <div
              key={item.id}
              className="flex flex-col items-center rounded-xl border border-border/80 bg-background p-3 text-center shadow-sm hover:border-primary/50 transition-colors"
              style={{ minWidth: "110px", minHeight: "120px" }}
            >
              <span className="mb-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-black text-primary">
                {index + 1}
              </span>
              <img
                src={item.url}
                alt={item.altText}
                className="h-16 w-16 object-contain"
                loading="lazy"
              />
              <span className="mt-2 text-xs font-semibold text-foreground capitalize">
                {item.altText.replace("Pictograma ARASAAC: ", "")}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="my-4 overflow-hidden rounded-2xl border border-border/60 shadow-sm">
      <img
        src={visuals[0].url}
        alt={visuals[0].altText}
        className="h-48 w-full object-cover sm:h-56"
        loading="lazy"
      />
    </div>
  );
};

