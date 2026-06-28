import { NavLink } from "react-router-dom";
import { ChefHat, Sparkles, Upload, BookMarked, ShoppingBasket } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n/LanguageProvider";
import type { TranslationKey } from "@/i18n/translations";
import { analyticsService } from "@/services/analyticsService";

const items: Array<{ to: string; labelKey: TranslationKey; icon: typeof ChefHat; featured?: boolean }> = [
  { to: "/app", labelKey: "nav.home", icon: ChefHat },
  { to: "/generate", labelKey: "nav.generate", icon: Sparkles },
  { to: "/saved", labelKey: "nav.recipes", icon: BookMarked, featured: true },
  { to: "/shopping-list", labelKey: "nav.shopping", icon: ShoppingBasket },
  { to: "/import", labelKey: "nav.import", icon: Upload },
];

export function MobileBottomNav() {
  const user = useAuthStore((s) => s.user);
  const { t } = useTranslation();
  if (!user) return null;
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border/70 bg-card/94 backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-2 py-2">
        {items.map(({ to, labelKey, icon: Icon, featured }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/app"}
            className={({ isActive }) =>
              cn(
                "motion-press flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-bold",
                featured
                  ? "mx-1 -mt-5 min-h-16 bg-primary px-3 py-2 text-primary-foreground shadow-elegant ring-4 ring-background hover:bg-primary/90"
                  : isActive ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              )
            }
            aria-label={featured ? t("nav.recipesAria") : t(labelKey)}
            onClick={() => {
              if (featured) analyticsService.capture("my_recipes_opened", { source: "mobile_bottom_nav" });
            }}
          >
            <Icon className="h-5 w-5" />
            {t(labelKey)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
