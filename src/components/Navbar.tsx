import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChefHat, LogOut, Sparkles, BookMarked, Crown, Refrigerator, User, CalendarDays, Layers, Shield, ShoppingBasket, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppLogo } from "@/components/AppLogo";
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
        <Link to="/" className="flex items-center gap-3 font-serif font-bold text-2xl text-[#333] mb-10">
          <AppLogo className="h-10 w-10 rounded-2xl shadow-sm" />
          <span>{APP_NAME}</span>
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
                      ? "bg-[#fff2ec] text-[#ff5a1f]"
                      : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                  )
                }
              >
                <Icon className={cn("h-5 w-5")} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        )}

        <div className="mt-auto space-y-3 pt-6 border-t border-gray-100">
          {user ? (
            <>
              {isPremium ? (
                <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-xl font-bold text-sm">
                  <Crown className="h-4 w-4" /> Premium Activo
                </div>
              ) : (
                <Button variant="outline" asChild className="motion-press w-full justify-start rounded-2xl text-amber-600 border-amber-200 hover:bg-amber-50">
                  <Link to="/pricing"><Crown className="mr-2 h-4 w-4" /> Ser Premium</Link>
                </Button>
              )}
              
              <Button variant="ghost" asChild className="motion-press w-full justify-start rounded-2xl text-gray-600 hover:bg-gray-50">
                <Link to="/profile"><User className="mr-2 h-4 w-4" /> Perfil</Link>
              </Button>
              
              {isCreator && (
                <Button variant="ghost" asChild className="motion-press w-full justify-start rounded-2xl text-gray-600 hover:bg-gray-50">
                  <Link to="/admin/bizum"><Shield className="mr-2 h-4 w-4" /> Admin</Link>
                </Button>
              )}
              
              <Button variant="ghost" onClick={handleLogout} className="motion-press w-full justify-start rounded-2xl text-gray-400 hover:text-red-600 hover:bg-red-50">
                <LogOut className="mr-2 h-4 w-4" /> Salir
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" asChild className="motion-press w-full rounded-2xl border-gray-200 text-gray-600">
                <Link to="/login">Entrar</Link>
              </Button>
              <Button asChild className="motion-press w-full rounded-2xl bg-[#ff5a1f] hover:bg-[#ff4500] text-white shadow-sm font-bold">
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
        <Link to="/" className="flex items-center gap-2 font-serif font-bold text-xl text-[#333]">
          <AppLogo className="h-8 w-8 rounded-xl shadow-sm" />
          <span>{APP_NAME}</span>
        </Link>

        <div className="flex items-center gap-2">
          {!user && (
            <>
              <Button variant="ghost" size="sm" asChild className="motion-press rounded-xl font-bold">
                <Link to="/login">Entrar</Link>
              </Button>
              <Button size="sm" asChild className="motion-press rounded-xl bg-[#ff5a1f] hover:bg-[#ff4500] text-white font-bold">
                <Link to="/register">Crear cuenta</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
