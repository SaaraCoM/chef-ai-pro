import { NavLink } from "react-router-dom";
import { BookMarked, ChefHat, Layers, ShoppingBasket, Sparkles } from "lucide-react";
import { useAuthStore } from "@/features/auth/authStore";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Inicio", icon: ChefHat },
  { to: "/batch-cooking", label: "Batch", icon: Layers },
  { to: "/generate", label: "Crear", icon: Sparkles },
  { to: "/shopping-list", label: "Compra", icon: ShoppingBasket },
  { to: "/saved", label: "Recetas", icon: BookMarked },
];

export function MobileBottomNav() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-border/50 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl select-none md:hidden"
    >
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-1 px-2 py-1.5">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              cn(
                "flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[11px] font-medium transition-colors",
                isActive
                  ? "bg-primary/10 text-primary font-semibold"
                  : "text-muted-foreground active:bg-muted/70",
              )
            }
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span className="leading-none">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
