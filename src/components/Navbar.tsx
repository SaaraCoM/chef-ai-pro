import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChefHat, LogOut, Sparkles, BookMarked, Crown, Refrigerator, User, CalendarDays, Layers, Shield, ShoppingBasket, Upload, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/features/auth/authStore";
import { authRepository } from "@/repositories/authRepository";
import { APP_NAME } from "@/core/constants";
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
  { to: "/chef", label: "Chef", icon: Bot },
];

export function Navbar() {
  const user = useAuthStore((s) => s.user);
  const isPremium = useAuthStore((s) => s.isPremium);
  const isCreator = useAuthStore((s) => s.profile?.isCreator ?? false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await authRepository.logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/40 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl gradient-primary text-primary-foreground shadow-elegant">
            <ChefHat className="h-5 w-5" />
          </span>
          <span className="hidden sm:inline">{APP_NAME}</span>
        </Link>

        {user && (
          <nav className="hidden items-center gap-1 md:flex">
            {items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )
                }
              >
                <Icon className="h-4 w-4" />
                <span className="hidden lg:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-2">
          {user ? (
            <>
              {isPremium ? (
                <Badge className="hidden gradient-primary text-primary-foreground sm:inline-flex">
                  <Crown className="mr-1 h-3 w-3" /> Premium
                </Badge>
              ) : (
                <Button variant="outline" size="sm" asChild className="hidden sm:inline-flex">
                  <Link to="/pricing"><Crown className="mr-1 h-4 w-4" /> Premium</Link>
                </Button>
              )}
              <Button variant="ghost" size="sm" asChild>
                <Link to="/profile"><User className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Perfil</span></Link>
              </Button>
              {isCreator && (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/admin/bizum"><Shield className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Admin</span></Link>
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/admin/knowledge"><span className="hidden sm:inline">Docs</span></Link>
                  </Button>
                </>
              )}
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Salir</span>
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/login">Entrar</Link>
              </Button>
              <Button size="sm" asChild className="gradient-primary text-primary-foreground">
                <Link to="/register">Registrarse</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
