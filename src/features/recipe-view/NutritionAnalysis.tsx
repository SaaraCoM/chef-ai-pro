import { Activity, AlertTriangle, CheckCircle2, Scale, Utensils } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { useRecipeStore } from "./recipeStore";
import { useTranslation } from "@/i18n/LanguageProvider";

function formatNumber(value: number, suffix: string): string {
  const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded}${suffix}`;
}

export function NutritionAnalysis() {
  const recipe = useRecipeStore((s) => s.current);
  const analysis = recipe?.nutritionAnalysis;
  const { text } = useTranslation();
  if (!recipe || !analysis) return null;

  const perServing = analysis.perServing;
  const score = Math.max(0, Math.min(100, Math.round(analysis.healthScore || 0)));
  const macroItems = [
    { label: text("Protein", "Proteína"), value: perServing.proteinGrams, suffix: " g" },
    { label: text("Carbohydrates", "Hidratos"), value: perServing.carbsGrams, suffix: " g" },
    { label: text("Fat", "Grasa"), value: perServing.fatGrams, suffix: " g" },
    { label: text("Fiber", "Fibra"), value: perServing.fiberGrams, suffix: " g" },
    { label: text("Sugar", "Azúcar"), value: perServing.sugarGrams, suffix: " g" },
    { label: text("Sodium", "Sodio"), value: perServing.sodiumMilligrams, suffix: " mg" },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-background p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Utensils className="h-4 w-4" />
            {text("Per serving", "Por ración")}
          </div>
          <p className="text-3xl font-extrabold">{formatNumber(perServing.kcal, " kcal")}</p>
        </div>
        <div className="rounded-2xl border border-border bg-background p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Scale className="h-4 w-4" />
            {text("Whole recipe", "Total receta")}
          </div>
          <p className="text-3xl font-extrabold">{formatNumber(analysis.total.kcal, " kcal")}</p>
        </div>
        <div className="rounded-2xl border border-border bg-background p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Activity className="h-4 w-4" />
            {text("Balance", "Balance")}
          </div>
          <p className="text-2xl font-extrabold">{score}/100</p>
          <Progress value={score} className="mt-3 h-2" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {macroItems.map((item) => (
          <div key={item.label} className="rounded-2xl border border-border bg-background p-4">
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-xl font-bold">{formatNumber(item.value, item.suffix)}</p>
          </div>
        ))}
      </div>

      {analysis.macroBalance ? (
        <p className="rounded-2xl border border-border bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">
          {analysis.macroBalance}
        </p>
      ) : null}

      {(analysis.highlights.length > 0 || analysis.cautions.length > 0) ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {analysis.highlights.length > 0 ? (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <CheckCircle2 className="h-4 w-4 text-accent" />
                {text("Highlights", "Puntos positivos")}
              </h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {analysis.highlights.map((item, index) => <li key={index}>- {item}</li>)}
              </ul>
            </div>
          ) : null}
          {analysis.cautions.length > 0 ? (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                {text("Things to consider", "A tener en cuenta")}
              </h4>
              <ul className="space-y-1 text-sm text-muted-foreground">
                {analysis.cautions.map((item, index) => <li key={index}>- {item}</li>)}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {analysis.stepInsights.length > 0 ? (
        <div className="space-y-3">
          <h4 className="text-sm font-semibold">{text("Nutrition notes by step", "Notas nutricionales por paso")}</h4>
          <div className="grid gap-3">
            {analysis.stepInsights.map((item, index) => (
              <div key={`${item.title}-${index}`} className="rounded-2xl border border-border bg-background p-4">
                <p className="font-semibold">{item.title || `${text("Step", "Paso")} ${index + 1}`}</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.instruction}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {analysis.disclaimer ? (
        <p className="text-xs leading-5 text-muted-foreground">{analysis.disclaimer}</p>
      ) : null}
    </div>
  );
}
