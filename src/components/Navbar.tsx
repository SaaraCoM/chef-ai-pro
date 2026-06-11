import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChefHat, LogOut, Sparkles, BookMarked, Crown, Refrigerator, User, CalendarDays, Layers, Shield, ShoppingBasket, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppLogo } from "@/components/AppLogo";
import { useAuthStore } from "@/features/auth/authStore";
import { authRepository } from "@/repositories/authRepository";
import { APP_NAME, APP_TAGLINE } from "@/core/constants";
import { cn } from "@/lib/utils";

const items = [
  { to: "/", label: "Inicio", icon: ChefHat },
  { to: "/generate", label: "Generar", icon: Sparkles },
  { to: "/fridge", label: "Nevera", icon: Refrigerator },
  { to: "/saved", label: "Mis recetas", icon: BookMarked },
  { to: "/planner", label: "Planner", icon: CalendarDays },
  { to: "/batch-cooking", label: "Batch", icon: Layers },
  { to: "/shopping-list", label: "Compra", icon: ShoppingBasket },
  { to: "/import", label: "Importar", icon: Upload },
];

export function Navbar({ isSidebar }: { isSidebar?: boolean }) {
  const user = useAuthStore((s) => s.user);
  const isPremium = useAuthStore((s) => s.isPremium);
  const isCreator = useAuthStore((s) => s.profile?.isCreator ?? false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await authRepository.logout();
    navigate("/login", { replace: true });
  };

  if (isSidebar) {
    return (
      <div className="flex h-full flex-col p-6">
        <Link to="/" className="mb-10 flex items-center gap-3">
          <AppLogo className="h-12 w-12 rounded-[1.4rem]" />
          <span className="leading-none">
            <span className="block text-2xl font-extrabold text-foreground">{APP_NAME}</span>
            <span className="mt-1 block text-xs font-bold text-primary">{APP_TAGLINE}</span>
          </span>
        </Link>

        {user && (
          <nav className="flex-1 space-y-1">
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  cn(
                    "motion-press flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold",
                    isActive
                      ? "bg-secondary text-foreground shadow-soft"
                      : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
                  )
                }
              >
                <Icon className={cn("h-5 w-5")} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        )}

        <div className="mt-auto space-y-3 border-t border-border pt-6">
          {user ? (
            <>
              {isPremium ? (
                <div className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-2 text-sm font-bold text-foreground">
                  <Crown className="h-4 w-4" /> Premium Activo
                </div>
              ) : (
                <Button variant="outline" asChild className="motion-press w-full justify-start rounded-2xl border-primary/35 text-foreground hover:bg-secondary">
                  <Link to="/pricing"><Crown className="mr-2 h-4 w-4" /> Ser Premium</Link>
                </Button>
              )}
              
              <Button variant="ghost" asChild className="motion-press w-full justify-start rounded-2xl text-muted-foreground hover:bg-secondary/70 hover:text-foreground">
                <Link to="/profile"><User className="mr-2 h-4 w-4" /> Perfil</Link>
              </Button>
              
              {isCreator && (
                <Button variant="ghost" asChild className="motion-press w-full justify-start rounded-2xl text-muted-foreground hover:bg-secondary/70 hover:text-foreground">
                  <Link to="/admin/bizum"><Shield className="mr-2 h-4 w-4" /> Admin</Link>
                </Button>
              )}
              
              <Button variant="ghost" onClick={handleLogout} className="motion-press w-full justify-start rounded-2xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                <LogOut className="mr-2 h-4 w-4" /> Salir
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" asChild className="motion-press w-full rounded-2xl border-border text-muted-foreground">
                <Link to="/login">Entrar</Link>
              </Button>
              <Button asChild className="motion-press w-full rounded-2xl bg-primary font-bold text-primary-foreground shadow-soft hover:bg-primary/90">
                <Link to="/register">Registrarse</Link>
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
        <Link to="/" className="flex items-center gap-2">
          <AppLogo className="h-9 w-9 rounded-2xl" />
          <span className="text-xl font-extrabold text-foreground">{APP_NAME}</span>
        </Link>

        <div className="flex items-center gap-2">
          {!user && (
            <>
              <Button variant="ghost" size="sm" asChild className="motion-press rounded-xl font-bold">
                <Link to="/login">Entrar</Link>
              </Button>
              <Button size="sm" asChild className="motion-press rounded-xl bg-primary font-bold text-primary-foreground hover:bg-primary/90">
                <Link to="/register">Crear cuenta</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
