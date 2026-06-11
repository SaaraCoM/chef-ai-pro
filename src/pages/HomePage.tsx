import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ChefHat,
  Heart,
  Home,
  ListChecks,
  Refrigerator,
  ShoppingBasket,
  Smile,
  Sparkles,
  Timer,
  Upload,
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

const workflow = [
  { title: "Easy", description: "Guía clara que hace simple cocinar.", icon: Smile },
  { title: "Comfortable", description: "Flujos tranquilos, sin pantalla saturada.", icon: Home },
  { title: "Friendly", description: "Una ayuda cercana para cada día.", icon: Heart },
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
    <div className="space-y-6 pb-10">
      <Seo
        title="NotCooked - Easy cooking for everyone"
        description="Easy cooking for everyone. Genera recetas con IA, ajusta raciones y cocina paso a paso con una guía clara."
        path="/"
      />

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(320px,0.88fr)] lg:items-stretch">
        <div className="relative overflow-hidden rounded-[2rem] border border-border bg-card p-7 shadow-soft sm:p-9 lg:p-10">
          <div className="absolute -right-28 -top-28 h-72 w-72 rounded-full bg-primary/12 blur-3xl" aria-hidden="true" />
          <div className="relative max-w-3xl">
            <div className="mb-7 inline-flex items-center gap-3 rounded-[1.6rem] border border-primary/20 bg-secondary px-3 py-2">
              <AppLogo className="h-12 w-12 rounded-[1.35rem]" />
              <span>
                <span className="block text-xl font-black leading-none text-foreground">NotCooked</span>
                <span className="mt-1 block text-sm font-bold text-primary">{APP_TAGLINE}</span>
              </span>
            </div>

            {user?.displayName ? (
              <p className="mb-3 text-sm font-bold text-primary">Hola, {user.displayName}</p>
            ) : null}
            <h1 className="max-w-[12ch] text-4xl font-black leading-[0.98] text-foreground sm:text-5xl md:text-[4rem]">
              Cocina fácil para todos
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Genera recetas, adapta lo que tienes y sigue cada paso con una interfaz amable,
              limpia y pensada para cocinar sin complicarte.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-2xl bg-primary px-6 font-black text-primary-foreground shadow-elegant hover:bg-primary/90"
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
                className="h-12 rounded-2xl border-border bg-card px-6 font-black text-foreground hover:border-primary/35 hover:bg-secondary"
              >
                <Link to="/fridge">
                  <Refrigerator className="h-5 w-5" />
                  Usar mi nevera
                </Link>
              </Button>
            </div>
          </div>

          <div className="relative mt-10 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
            {workflow.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="font-black leading-5 text-foreground">{item.title}</p>
                    <p className="mt-1 text-sm leading-5 text-muted-foreground">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="action-tile group flex min-h-[104px] items-center gap-4 rounded-[1.5rem] p-4"
              >
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-[1.2rem] border transition-[background-color,border-color,color,transform] duration-150 ease-out group-hover:scale-[1.03]",
                    action.primary
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-primary/15 bg-secondary text-primary",
                  )}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mb-1 block font-black text-foreground">{action.title}</span>
                  <span className="block text-sm leading-5 text-muted-foreground">{action.description}</span>
                </span>
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-[color,transform] duration-150 ease-out group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="rounded-[2rem] border border-primary/20 bg-secondary p-6 sm:p-7">
        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <h2 className="text-2xl font-black leading-tight text-foreground sm:text-3xl">
              Una app que se siente como casa
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
              La marca NotCooked es cálida, simple y bienvenida para cualquier nivel de cocina.
              La interfaz prioriza decisiones claras, botones grandes y progreso visible.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {productSteps.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-[1.4rem] border border-primary/15 bg-card p-4 shadow-soft">
                  <Icon className="mb-3 h-5 w-5 text-primary" />
                  <p className="font-black text-foreground">{item.title}</p>
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {secondaryActions.map((action) => {
          const Icon = action.icon;
          return (
            <article
              key={action.to}
              className="motion-surface flex min-h-[220px] flex-col rounded-[1.5rem] border border-border bg-card p-5 shadow-soft"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[1.2rem] bg-secondary text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-black leading-6 text-foreground">{action.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{action.description}</p>
              <Link
                to={action.to}
                className="motion-press mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-secondary px-4 text-sm font-black text-foreground outline-none hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {action.cta}
              </Link>
            </article>
          );
        })}
      </section>
    </div>
  );
}
