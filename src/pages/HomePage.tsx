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
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";

const primaryActions = [
  {
    to: "/generate",
    title: "Crear receta nueva",
    description: "Ingredientes, utensilios, raciones y dieta a tu medida.",
    icon: Sparkles,
    featured: true,
  },
  {
    to: "/fridge",
    title: "Cocinar con mi nevera",
    description: "Aprovecha lo que ya tienes sin improvisar.",
    icon: Refrigerator,
  },
  {
    to: "/import",
    title: "Importar desde cualquier sitio",
    description: "Reels, YouTube, TikTok, webs, fotos o PDF.",
    icon: Upload,
  },
  {
    to: "/planner",
    title: "Plan semanal y lista PDF",
    description: "Organiza la semana y descarga tu compra por pasillos.",
    icon: CalendarDays,
  },
];

const workflowNotes = [
  {
    title: "Ajuste con IA en vivo",
    body: "¿Muy ácido, salado o te sobra cantidad? Abre el chat mientras cocinas y el chef reescribe cantidades y pasos al instante.",
    icon: MessageSquareText,
  },
  {
    title: "Caché compartida inteligente",
    body: "Las recetas ya generadas se reutilizan al momento para otros usuarios sin esperar ni regenerar desde cero.",
    icon: Sparkles,
  },
  {
    title: "Favoritos y compra en PDF",
    body: "Marca tus platos clave con un corazón y exporta cualquier lista de la compra ordenada en PDF listo para el súper.",
    icon: Heart,
  },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-12 pb-6">
      <Seo
        title="NotCooked — Cocina inteligente con IA"
        description="Genera recetas con IA, ajústalas en vivo por chat, importa desde Reels/YouTube/fotos/PDF, planifica tu semana y exporta tu lista de la compra a PDF."
        path="/"
      />

      {/* Asymmetric editorial hero */}
      <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <AppLogo className="h-12 w-12 rounded-2xl shadow-sm" />
            <span className="font-serif text-lg font-semibold tracking-tight text-foreground">NotCooked</span>
          </div>

          <h1 className="max-w-xl text-balance text-4xl font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-6xl">
            Cocina real, pensada para tu nevera.
          </h1>

          <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
            {user?.displayName ? `Hola, ${user.displayName}. ` : ""}
            Genera recetas adaptadas a lo que tienes, ajústalas por chat mientras cocinas y convierte tu semana en una lista de la compra lista en PDF.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg" className="h-12 rounded-xl gradient-primary px-6 text-base font-semibold text-primary-foreground shadow-elegant transition-transform hover:scale-[1.02]">
              <Link to="/generate">
                <Sparkles className="mr-2 h-4 w-4" />
                Generar receta
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-12 rounded-xl border-border/80 bg-card px-5 text-base font-medium">
              <Link to="/saved">
                <BookMarked className="mr-2 h-4 w-4" />
                Mis recetas
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="h-12 rounded-xl px-4 text-base text-muted-foreground hover:text-foreground">
              <Link to="/shopping-list">
                <ShoppingBasket className="mr-2 h-4 w-4" />
                Lista
              </Link>
            </Button>
          </div>
        </div>

        {/* Clean action rail */}
        <div className="divide-y divide-border/70 overflow-hidden rounded-2xl border border-border/80 bg-card">
          {primaryActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-secondary/50 stagger-in"
                style={{ animationDelay: `${index * 45}ms` }}
              >
                <span
                  className={
                    action.featured
                      ? "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl gradient-primary text-primary-foreground"
                      : "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"
                  }
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold tracking-tight text-foreground">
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
      </section>

      {/* Open editorial feature strip — no boxed card soup */}
      <section className="border-t border-border/70 pt-10">
        <div className="grid gap-8 md:grid-cols-3">
          {workflowNotes.map(({ title, body, icon: Icon }) => (
            <div key={title} className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-foreground">
                <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold tracking-tight">{title}</h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
