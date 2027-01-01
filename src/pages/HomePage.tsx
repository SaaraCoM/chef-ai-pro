import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  Layers,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadingPot3D } from "@/components/three/LoadingPot3D";
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";

const shortcuts = [
  { to: "/fridge", label: "Nevera", icon: Refrigerator },
  { to: "/saved", label: "Mis recetas", icon: BookMarked },
  { to: "/shopping-list", label: "Compra", icon: ShoppingBasket },
  { to: "/import", label: "Importar", icon: Upload },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  const firstName = user?.displayName?.split(" ")[0];

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-6">
      <Seo
        title="NotCooked"
        description="Tu cocina organizada con IA."
        path="/"
      />

      {/* Serene, refined hero */}
      <section className="grid items-center gap-6 rounded-3xl border border-border/60 bg-card/85 p-6 shadow-glass backdrop-blur-md sm:grid-cols-[1.15fr_0.85fr] sm:p-10">
        <div className="space-y-5">
          <h1 className="font-display text-3xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl">
            {firstName ? `Hola, ${firstName}` : "¿Qué cocinamos hoy?"}
          </h1>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <Button
              asChild
              size="lg"
              className="h-12 rounded-2xl gradient-primary px-6 text-sm font-bold text-primary-foreground shadow-elegant transition-transform hover:scale-[1.02]"
            >
              <Link to="/batch-cooking">
                <Layers className="mr-2 h-4 w-4" />
                Batch cooking
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 rounded-2xl border-border/70 bg-background/80 px-5 text-sm font-semibold"
            >
              <Link to="/generate">
                <Sparkles className="mr-2 h-4 w-4 text-primary" />
                Nueva receta
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex items-center justify-center">
          <LoadingPot3D className="h-44 w-44 sm:h-52 sm:w-52" />
        </div>
      </section>

      {/* Clean minimal shortcut grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shortcuts.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="group flex flex-col justify-between gap-4 rounded-2xl border border-border/60 bg-card/85 p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glass"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <span className="flex items-center justify-between font-display text-sm font-semibold text-foreground">
              {label}
              <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
