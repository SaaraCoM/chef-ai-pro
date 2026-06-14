import { NavLink } from "react-router-dom";
import { ChefHat, Sparkles, Upload, CalendarDays, ShoppingBasket } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { cn } from "@/lib/utils";

const items = [
  { to: "/app", label: "Inicio", icon: ChefHat },
  { to: "/generate", label: "Generar", icon: Sparkles },
  { to: "/planner", label: "Planner", icon: CalendarDays },
  { to: "/shopping-list", label: "Compra", icon: ShoppingBasket },
  { to: "/import", label: "Importar", icon: Upload },
];

export function MobileBottomNav() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-border/70 bg-card/94 backdrop-blur-xl md:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-2 py-2">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/app"}
            className={({ isActive }) =>
              cn(
                "motion-press flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-bold",
                isActive ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              )
            }
          >
            <Icon className="h-5 w-5" />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
