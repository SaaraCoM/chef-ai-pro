import { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { Crown } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/**
 * Restricts access to a route/section to Premium users.
 * Free users see an upsell card.
 */
export function PremiumGate({ children, title, description }: { children: ReactNode; title?: string; description?: string }) {
  const { user, isPremium, initialized } = useAuthStore();
  if (!initialized) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (isPremium) return <>{children}</>;
  return (
    <div className="mx-auto max-w-xl py-10">
      <Card className="border-primary/40 bg-primary/5 p-8 text-center animate-fade-in">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
          <Crown className="h-7 w-7" />
        </div>
        <h2 className="mb-2 text-2xl font-bold">{title ?? "Función Premium"}</h2>
        <p className="mb-6 text-muted-foreground">
          {description ?? "Esta sección está disponible solo para usuarios Premium."}
        </p>
        <Button asChild className="gradient-primary text-primary-foreground shadow-elegant">
          <Link to="/pricing"><Crown className="mr-2 h-4 w-4" /> Hazte Premium</Link>
        </Button>
      </Card>
    </div>
  );
}