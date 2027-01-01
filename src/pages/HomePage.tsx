import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  Heart,
  MessageSquareText,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/AppLogo";
import { LoadingPot3D } from "@/components/three/LoadingPot3D";
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";

const primaryActions = [
  {
    to: "/generate",
    title: "Crear receta nueva",
    description: "Elige comensales en la mesa 3D y enciende tu cocina.",
    icon: Sparkles,
    featured: true,
  },
  {
    to: "/fridge",
    title: "Abrir mi nevera 3D",
    description: "Añade lo que tienes y cocina sin desperdiciar nada.",
    icon: Refrigerator,
  },
  {
    to: "/planner",
    title: "Plan semanal y súper",
    description: "Organiza tu semana y arrastra el carrito a tu súper.",
    icon: CalendarDays,
  },
  {
    to: "/import",
    title: "Importar receta",
    description: "Reels, YouTube, TikTok, webs, fotos o PDF.",
    icon: Upload,
  },
];

const workflowNotes = [
  {
    title: "Ajuste con IA en vivo",
    body: "¿Muy ácido, salado o te sobra cantidad? Abre el chat mientras cocinas y el chef reescribe cantidades y pasos al instante.",
    icon: MessageSquareText,
  },
  {
    title: "Caché compartida al instante",
    body: "Las recetas ya generadas se reutilizan al momento entre usuarios sin esperar ni regenerar desde cero.",
    icon: Sparkles,
  },
  {
    title: "Favoritos y compra en PDF",
    body: "Marca tus platos clave con un corazón, elige tu súper arrastrando el carrito 3D y exporta la compra en PDF.",
    icon: Heart,
  },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-12 pb-6">
      <Seo
        title="NotCooked — Cocina lúdica e inteligente con IA"
        description="Genera recetas con IA, ajústalas en vivo por chat, elige comensales y electrodomésticos en 3D, planifica tu semana y exporta tu compra a PDF."
        path="/"
      />

      {/* Playful Warm 3D Hero */}
      <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <AppLogo className="h-12 w-12 rounded-2xl shadow-sm" />
            <span className="font-display text-xl font-bold tracking-tight text-foreground">
              Not<span className="text-primary">Cooked</span>
            </span>
          </div>

          <h1 className="max-w-xl text-balance font-display text-4xl font-bold leading-[1.06] tracking-[-0.02em] text-foreground sm:text-6xl">
            Cocina sin drama, a tu ritmo y con tu nevera.
          </h1>

          <p className="max-w-lg text-base font-medium leading-relaxed text-muted-foreground sm:text-lg">
            {user?.displayName ? `¡Hola, ${user.displayName}! ` : ""}
            Elige comensales en la mesa 3D, enciende tus electrodomésticos, ajusta cualquier plato por chat en vivo y arrastra el carrito a tu súper.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              asChild
              size="lg"
              className="h-12 rounded-2xl gradient-primary px-6 text-base font-extrabold text-primary-foreground shadow-[0_5px_0_hsl(var(--primary-deep))] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <Link to="/generate">
                <Sparkles className="mr-2 h-4 w-4" />
                Generar receta
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-12 rounded-2xl border-2 border-border bg-card px-5 text-base font-bold transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <Link to="/saved">
                <BookMarked className="mr-2 h-4 w-4" />
                Mis recetas
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="h-12 rounded-2xl px-4 text-base font-bold text-muted-foreground hover:text-foreground"
            >
              <Link to="/shopping-list">
                <ShoppingBasket className="mr-2 h-4 w-4" />
                Compra
              </Link>
            </Button>
          </div>
        </div>

        {/* Interactive 3D Hero Stage + Action Rail */}
        <div className="space-y-4">
          <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-border bg-gradient-to-br from-[#FFE8D1]/70 via-card to-accent/10 p-4 dark:from-primary/15 dark:via-card dark:to-accent/10">
            <LoadingPot3D className="h-44 w-44 sm:h-52 sm:w-52" />
            <p className="font-display text-sm font-bold text-primary">
              Siempre algo rico cociéndose con IA
            </p>
          </div>

          <div className="divide-y divide-border/70 overflow-hidden rounded-3xl border-2 border-border bg-card">
            {primaryActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-secondary/60 stagger-in"
                  style={{ animationDelay: `${index * 45}ms` }}
                >
                  <span
                    className={
                      action.featured
                        ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-sm"
                        : "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary"
                    }
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[15px] font-bold tracking-tight text-foreground">
                      {action.title}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {action.description}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Open playful feature strip */}
      <section className="border-t-2 border-border/70 pt-10">
        <div className="grid gap-8 md:grid-cols-3">
          {workflowNotes.map(({ title, body, icon: Icon }) => (
            <div key={title} className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-foreground">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>
              </div>
              <p className="max-w-sm text-sm font-medium leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
