import { Link } from "react-router-dom";
import { BookMarked, Crown, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { useUsageLimits } from "./useUsageLimits";
import { useTranslation } from "@/i18n/LanguageProvider";

export function UsageStatusCard() {
  const u = useUsageLimits();
  const { text } = useTranslation();

  if (u.isPremium) {
    return (
      <Card className="rounded-2xl border-primary/30 bg-primary/5">
        <CardContent className="flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-elegant">
            <Crown className="h-4 w-4" />
          </span>
          <div className="text-sm">
            <p className="font-medium">{text("Premium plan active", "Plan Premium activo")}</p>
            <p className="text-muted-foreground">{text("Unlimited generation, imports, and saves.", "Generación, importación y guardado ilimitados.")}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const recipesPct = Math.min(100, (u.recipesToday / u.recipesLimit) * 100);
  const savedPct = Math.min(100, (u.savedCount / u.savedLimit) * 100);

  return (
    <Card className="rounded-2xl">
      <CardContent className="space-y-4 p-4">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-medium">
              <Sparkles className="h-4 w-4 text-primary" /> {text("Generate or import today", "Generar o importar hoy")}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {u.recipesToday} / {u.recipesLimit}
            </span>
          </div>
          <Progress value={recipesPct} className="h-2" />
        </div>
        <div>
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-medium">
              <BookMarked className="h-4 w-4 text-primary" /> {text("Saved recipes", "Recetas guardadas")}
            </span>
            <span className="tabular-nums text-muted-foreground">
              {u.savedCount} / {u.savedLimit}
            </span>
          </div>
          <Progress value={savedPct} className="h-2" />
        </div>
        <Button asChild variant="outline" size="sm" className="w-full">
          <Link to="/pricing">
            <Crown className="mr-2 h-4 w-4" />
            {text("Upgrade to Premium for unlimited access", "Sube a Premium para ilimitado")}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
