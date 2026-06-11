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
  Trophy,
  Upload,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";
import { cn } from "@/lib/utils";

const quickActions = [
  {
    to: "/generate",
    title: "Pedir receta con IA",
    description: "Convierte una idea en una receta guiada.",
    icon: Sparkles,
    primary: true,
  },
  {
    to: "/fridge",
    title: "Cocinar con mi nevera",
    description: "Aprovecha ingredientes que ya tienes a mano.",
    icon: Refrigerator,
  },
  {
    to: "/shopping-list",
    title: "Lista de compra",
    description: "Revisa y marca ingredientes pendientes.",
    icon: ShoppingBasket,
  },
  {
    to: "/import",
    title: "Importar receta",
    description: "Guarda una receta externa en formato usable.",
    icon: Upload,
  },
];

const workflow = [
  { title: "Genera", description: "Pide un plato concreto o parte de ingredientes.", icon: Wand2 },
  { title: "Ajusta", description: "Raciones, utensilios y restricciones claras.", icon: ListChecks },
  { title: "Cocina", description: "Sigue retos guiados con temporizadores.", icon: Timer },
];

const secondaryActions = [
  {
    to: "/shopping-list",
    title: "Lista de compra",
    description: "Ingredientes de recetas y planner en una lista editable.",
    icon: ShoppingBasket,
    cta: "Abrir lista",
  },
  {
    to: "/import",
    title: "Importar receta",
    description: "Pega una URL o texto y guárdalo como receta interactiva.",
    icon: Upload,
    cta: "Importar ahora",
  },
  {
    to: "/planner",
    title: "Plan semanal",
    description: "Organiza comidas y genera compra unificada al instante.",
    icon: CalendarDays,
    cta: "Abrir planner",
  },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-7 pb-10">
      <Seo
        title="NotCooked - Genera recetas con IA"
        description="Tu chef personal con IA: genera recetas, ajusta raciones, cocina paso a paso y exporta a PDF. Recetas adaptadas a tus ingredientes y restricciones."
        path="/"
      />

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.18fr)_minmax(320px,0.82fr)] lg:items-stretch">
        <div className="relative overflow-hidden rounded-[1.75rem] border border-border bg-card p-7 shadow-soft sm:p-9 lg:p-10">
          <div className="max-w-3xl">
            {user?.displayName ? (
              <p className="mb-4 text-sm font-semibold text-primary">Hola, {user.displayName}</p>
            ) : null}
            <h1 className="max-w-[11ch] text-4xl font-semibold leading-[1.05] text-foreground sm:text-5xl md:text-[3.4rem]">
              Tu cocina guiada por IA
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              Decide qué cocinar, adapta la receta a lo que tienes y sigue cada paso con tiempos,
              pistas y progreso claro.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-2xl bg-primary px-6 font-bold text-primary-foreground shadow-soft transition-[background-color,box-shadow,transform] duration-150 ease-out hover:-translate-y-0.5 hover:bg-primary/90 hover:shadow-elegant active:translate-y-0 active:scale-[0.98]"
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
                className="h-12 rounded-2xl border-border bg-card px-6 font-bold text-foreground transition-[background-color,border-color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:border-primary/35 hover:bg-secondary active:translate-y-0 active:scale-[0.98]"
              >
                <Link to="/saved">
                  <BookMarked className="h-5 w-5" />
                  Ver guardadas
                </Link>
              </Button>
            </div>
          </div>

          <div className="mt-10 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
            {workflow.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-bold leading-5 text-foreground">{item.title}</p>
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
                className="group flex min-h-[104px] items-center gap-4 rounded-[1.35rem] border border-border bg-card p-4 shadow-soft outline-none transition-[background-color,border-color,box-shadow,transform] duration-150 ease-out hover:-translate-y-0.5 hover:border-primary/35 hover:bg-secondary/70 hover:shadow-elegant focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.99]"
              >
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition-[background-color,border-color,color,transform] duration-150 ease-out group-hover:scale-[1.03]",
                    action.primary
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-primary/15 bg-primary/10 text-primary",
                  )}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="mb-1 block font-bold text-foreground">{action.title}</span>
                  <span className="block text-sm leading-5 text-muted-foreground">{action.description}</span>
                </span>
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-[color,transform] duration-150 ease-out group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-primary/15 bg-primary/5 p-6 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card text-primary shadow-soft">
              <Trophy className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-2xl font-semibold leading-tight text-foreground">
                Cocina con retos, no con dudas
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                El modo cocinar convierte cada receta en pasos visibles, temporizadores y acciones
                fáciles de confirmar mientras estás en la cocina.
              </p>
            </div>
          </div>
          <Button
            asChild
            variant="outline"
            className="h-11 shrink-0 rounded-2xl border-primary/25 bg-card font-bold text-primary transition-[background-color,border-color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:border-primary/45 hover:bg-primary/10 active:translate-y-0 active:scale-[0.98]"
          >
            <Link to="/generate">
              <ChefHat className="h-4 w-4" />
              Empezar
            </Link>
          </Button>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {secondaryActions.map((action) => {
          const Icon = action.icon;
          return (
            <article
              key={action.to}
              className="flex min-h-[220px] flex-col rounded-[1.35rem] border border-border bg-card p-5 shadow-soft"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-xl font-semibold leading-6 text-foreground">{action.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{action.description}</p>
              <Link
                to={action.to}
                className="mt-5 inline-flex h-11 items-center justify-center rounded-2xl bg-secondary px-4 text-sm font-bold text-foreground outline-none transition-[background-color,color,transform] duration-150 ease-out hover:-translate-y-0.5 hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.98]"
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
