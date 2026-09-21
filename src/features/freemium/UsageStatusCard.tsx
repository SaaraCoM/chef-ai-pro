import { Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useUsageLimits } from "./useUsageLimits";

export function UsageStatusCard() {
  const usage = useUsageLimits();
  if (usage.error) return <Card className="rounded-2xl"><CardContent className="p-4" role="status">
    <p>No se pudo consultar el consumo de hoy.</p>
    <button type="button" onClick={usage.retry} className="min-h-11 underline">Reintentar</button>
  </CardContent></Card>;
  return <Card className="rounded-2xl">
    <CardContent className="space-y-3 p-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 font-medium"><Sparkles aria-hidden className="h-4 w-4 text-primary" />Recetas de hoy</span>
        <span className="tabular-nums">{usage.loading ? "Cargando…" : usage.recipesToday + " / " + usage.recipesLimit}</span>
      </div>
      <Progress aria-label="Recetas consumidas hoy" value={Math.min(100, usage.recipesToday / usage.recipesLimit * 100)} className="h-2" />
      <p className="text-sm text-muted-foreground">{usage.recipesRemaining === 0
        ? "Has alcanzado las 10 recetas de hoy. Vuelve mañana para seguir cocinando."
        : "10 recetas al día para todos, entre generación e importación. Reinicio a las 00:00 UTC."}</p>
    </CardContent>
  </Card>;
}
