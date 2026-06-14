import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ChefHat,
  ListChecks,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Timer,
  Upload,
  User,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/AppLogo";
import { APP_TAGLINE } from "@/core/constants";
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";
import { cn } from "@/lib/utils";

const quickActions = [
  {
    to: "/generate",
    title: "Pedir receta con IA",
    description: "De una idea a una receta clara en segundos.",
    icon: Sparkles,
    primary: true,
  },
  {
    to: "/fridge",
    title: "Cocinar con mi nevera",
    description: "Aprovecha lo que tienes en casa.",
    icon: Refrigerator,
  },
  {
    to: "/shopping-list",
    title: "Lista de compra",
    description: "Ingredientes agrupados y fáciles de marcar.",
    icon: ShoppingBasket,
  },
  {
    to: "/import",
    title: "Importar receta",
    description: "Convierte una receta externa en pasos usables.",
    icon: Upload,
  },
];

const productSteps = [
  { title: "Genera", description: "Pide un plato o empieza por ingredientes.", icon: Wand2 },
  { title: "Ajusta", description: "Raciones, utensilios y restricciones.", icon: ListChecks },
  { title: "Cocina", description: "Sigue pasos, temporizadores y progreso.", icon: Timer },
];

const secondaryActions = [
  {
    to: "/saved",
    title: "Recetas guardadas",
    description: "Vuelve rápido a tus platos favoritos.",
    icon: BookMarked,
    cta: "Ver recetas",
  },
  {
    to: "/planner",
    title: "Plan semanal",
    description: "Organiza comidas y compra sin rehacer listas.",
    icon: CalendarDays,
    cta: "Abrir planner",
  },
  {
    to: "/generate",
    title: "Modo cocinar",
    description: "Recetas convertidas en una guía paso a paso.",
    icon: ChefHat,
    cta: "Empezar",
  },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-10 pb-10">
      <Seo
        title="NotCooked - Panel de cocina"
        description="Genera recetas con IA, ajusta raciones y cocina paso a paso con una guía clara."
        path="/app"
        noIndex
      />

      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="pt-2">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-3">
              <AppLogo className="h-12 w-12 rounded-[1.35rem]" />
              <span>
                <span className="block text-xl font-semibold leading-none text-foreground">NotCooked</span>
                <span className="mt-1 block text-sm font-semibold text-primary">{APP_TAGLINE}</span>
              </span>
            </div>
            <Button
              asChild
              variant="outline"
              size="icon"
              className="h-11 w-11 rounded-full border-border bg-background"
              aria-label="Abrir perfil"
            >
              <Link to="/profile">
                <User className="h-5 w-5" />
              </Link>
            </Button>
          </div>

          {user?.displayName ? (
            <p className="mb-3 text-sm font-semibold text-primary">Hola, {user.displayName}</p>
          ) : null}
          <h1 className="max-w-[13ch] text-4xl font-semibold leading-[0.98] text-foreground sm:text-5xl md:text-[4rem]">
            Cocina fácil para todos
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Genera recetas, adapta lo que tienes y sigue cada paso con una interfaz limpia,
            pensada para decidir rápido y cocinar sin perderte.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button
              asChild
              size="lg"
              className="h-12 rounded-2xl bg-primary px-6 font-semibold text-primary-foreground shadow-elegant hover:bg-primary/90"
            >
              <Link to="/generate">
                <Sparkles className="h-5 w-5" />
                Crear receta
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 rounded-2xl border-border bg-transparent px-6 font-semibold text-foreground hover:border-primary/35 hover:bg-secondary"
            >
              <Link to="/fridge">
                <Refrigerator className="h-5 w-5" />
                Usar mi nevera
              </Link>
            </Button>
          </div>
        </div>

        <nav className="divide-y divide-border border-y border-border bg-background">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="group flex min-h-[92px] items-center gap-4 py-4"
              >
                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-[background-color,color,transform] duration-150 ease-out group-hover:scale-[1.03]",
                    action.primary
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-primary",
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mb-1 block font-semibold text-foreground">{action.title}</span>
                  <span className="block text-sm leading-5 text-muted-foreground">{action.description}</span>
                </span>
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-[color,transform] duration-150 ease-out group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
            );
          })}
        </nav>
      </section>

      <section className="border-y border-border bg-card py-6">
        <div className="grid gap-6 sm:grid-cols-3">
          {productSteps.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex gap-3">
                <Icon className="mt-1 h-5 w-5 shrink-0 text-primary" />
                <span>
                  <p className="font-semibold text-foreground">{item.title}</p>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">{item.description}</p>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3">
        {secondaryActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className="group flex items-center gap-4 border-b border-border py-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-semibold leading-6 text-foreground">{action.title}</span>
                <span className="mt-1 block text-sm leading-6 text-muted-foreground">{action.description}</span>
              </span>
              <span className="hidden text-sm font-semibold text-primary sm:inline">{action.cta}</span>
              <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
            </Link>
          );
        })}
      </section>
    </div>
  );
}
