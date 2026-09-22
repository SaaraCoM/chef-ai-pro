import { NavLink } from "react-router-dom";
import { CalendarDays, FileDown, Refrigerator, Sparkles, BookMarked, User } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n/LanguageProvider";
import { analyticsService } from "@/services/analyticsService";

const items = [
  { to: "/saved", english: "My recipes", spanish: "Mis recetas", icon: BookMarked },
  { to: "/generate", english: "Create recipe", spanish: "Crear receta", icon: Sparkles },
  { to: "/fridge", english: "My fridge", spanish: "Mi nevera", icon: Refrigerator },
  { to: "/import", english: "Import", spanish: "Importar", icon: FileDown },
  { to: "/planner", english: "Weekly plan", spanish: "Plan semanal", icon: CalendarDays },
  { to: "/profile", english: "Profile", spanish: "Perfil", icon: User },
];

export function MobileBottomNav() {
  const user = useAuthStore((s) => s.user);
  const { text } = useTranslation();
  if (!user) return null;
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border/70 bg-card/94 backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-2 py-2">
        {items.map(({ to, english, spanish, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              cn(
                "motion-press flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 text-[9px] font-bold sm:text-[10px]",
                isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              )
            }
            aria-label={text(english, spanish)}
            onClick={() => {
              if (to === "/saved") analyticsService.capture("my_recipes_opened", { source: "mobile_bottom_nav" });
            }}
          >
            <Icon className="h-5 w-5" />
            <span className="max-w-full truncate">{text(english, spanish)}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
