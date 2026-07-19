import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChefHat, LogOut, Sparkles, BookMarked, Crown, Refrigerator, User, CalendarDays, ShoppingBasket, Upload, CookingPot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppLogo } from "@/components/AppLogo";
import { useAuthStore } from "@/features/auth/authStore";
import { authRepository } from "@/repositories/authRepository";
import { APP_NAME, APP_TAGLINE } from "@/core/constants";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n/LanguageProvider";
import type { TranslationKey } from "@/i18n/translations";
import { analyticsService } from "@/services/analyticsService";

const items: Array<{ to: string; labelKey: TranslationKey; icon: typeof ChefHat }> = [
  { to: "/app", labelKey: "nav.home", icon: ChefHat },
  { to: "/generate", labelKey: "nav.generate", icon: Sparkles },
  { to: "/fridge", labelKey: "nav.fridge", icon: Refrigerator },
  { to: "/saved", labelKey: "nav.recipes", icon: BookMarked },
  { to: "/planner", labelKey: "nav.planner", icon: CalendarDays },
  { to: "/batch-cooking", labelKey: "nav.batchCooking", icon: CookingPot },
  { to: "/shopping-list", labelKey: "nav.shopping", icon: ShoppingBasket },
  { to: "/import", labelKey: "nav.import", icon: Upload },
];

export function Navbar({ isSidebar }: { isSidebar?: boolean }) {
  const user = useAuthStore((s) => s.user);
  const isPremium = useAuthStore((s) => s.isPremium);
  const navigate = useNavigate();
  const { t, text } = useTranslation();

  const handleLogout = async () => {
    await authRepository.logout();
    analyticsService.reset();
    navigate("/login", { replace: true });
  };

  if (isSidebar) {
    return (
      <div className="flex h-full flex-col px-5 py-6">
        <Link to="/app" className="mb-8 flex flex-col items-start gap-2 border-b border-border/80 pb-6">
          <AppLogo variant="wordmark" className="h-12 w-44 bg-transparent" />
          <span className="text-xs font-semibold text-muted-foreground">{APP_TAGLINE}</span>
        </Link>

        {user && (
          <nav className="flex-1 space-y-0.5">
            {items.map(({ to, labelKey, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/app"}
                className={({ isActive }) =>
                  cn(
                    "motion-press flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold",
                    isActive
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
                  )
                }
              >
                <Icon className={cn("h-5 w-5")} />
                <span>{t(labelKey)}</span>
              </NavLink>
            ))}
          </nav>
        )}

        <div className="mt-auto space-y-2 border-t border-border/80 pt-5">
          {user ? (
            <>
              {isPremium ? (
                <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-sm font-bold text-foreground">
                  <Crown className="h-4 w-4" /> {text("Premium active", "Premium activo")}
                </div>
              ) : (
                <Button variant="outline" asChild className="motion-press w-full justify-start rounded-xl border-primary/35 text-foreground hover:bg-secondary">
                  <Link to="/pricing"><Crown className="mr-2 h-4 w-4" /> {text("Go Premium", "Ser Premium")}</Link>
                </Button>
              )}
              
              <Button variant="ghost" asChild className="motion-press w-full justify-start rounded-xl text-muted-foreground hover:bg-secondary/70 hover:text-foreground">
                <Link to="/profile"><User className="mr-2 h-4 w-4" /> {t("nav.profile")}</Link>
              </Button>
              
              <Button variant="ghost" onClick={handleLogout} className="motion-press w-full justify-start rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                <LogOut className="mr-2 h-4 w-4" /> {t("nav.logout")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" asChild className="motion-press w-full rounded-xl border-border text-muted-foreground">
                <Link to="/login">{text("Sign in", "Entrar")}</Link>
              </Button>
              <Button asChild className="motion-press w-full rounded-xl bg-primary font-bold text-primary-foreground shadow-soft hover:bg-primary/90">
                <Link to="/register">{text("Register", "Registrarse")}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  // Mobile Topbar version
  return (
    <header className="px-4 py-3 sm:px-6">
      <div className="flex items-center justify-between gap-4">
        <Link to="/app" className="flex items-center gap-2">
          <AppLogo variant="wordmark" className="h-9 w-32 bg-transparent" />
          <span className="sr-only">{APP_NAME}</span>
        </Link>

        <div className="flex items-center gap-2">
          {!user && (
            <>
              <Button variant="ghost" size="sm" asChild className="motion-press rounded-xl font-bold">
                <Link to="/login">{text("Sign in", "Entrar")}</Link>
              </Button>
              <Button size="sm" asChild className="motion-press rounded-xl bg-primary font-bold text-primary-foreground hover:bg-primary/90">
                <Link to="/register">{text("Create account", "Crear cuenta")}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
