import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ChefHat,
  Clock,
  ListChecks,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Timer,
  Trophy,
  Upload,
  Wand2,
} from "lucide-react";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { AppLogo } from "@/components/AppLogo";
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";

const quickActions = [
  { to: "/generate", title: "Pedir una receta concreta", description: "Escribe el plato que quieres y la IA lo prepara.", icon: Sparkles, primary: true },
  { to: "/fridge", title: "Cocinar con mi nevera", description: "Usa ingredientes que ya tienes.", icon: Refrigerator },
  { to: "/shopping-list", title: "Lista de la compra", description: "Revisa y marca ingredientes.", icon: ShoppingBasket },
  { to: "/import", title: "Importar receta", description: "Convierte URL o texto en receta.", icon: Upload },
];

const workflow = [
  { title: "Genera", description: "Pide un plato concreto o parte de ingredientes.", icon: Wand2 },
  { title: "Ajusta", description: "Raciones, utensilios y restricciones quedan claros.", icon: ListChecks },
  { title: "Cocina", description: "Sigue retos, temporizadores y pistas paso a paso.", icon: Timer },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-10">
      <Seo
        title="NotCooked - Genera recetas con IA"
        description="Tu chef personal con IA: genera recetas, ajusta raciones, cocina paso a paso y exporta a PDF. Recetas adaptadas a tus ingredientes y restricciones."
        path="/"
      />

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.18fr)_minmax(320px,0.82fr)] lg:items-stretch">
        <div className="surface-panel relative overflow-hidden rounded-[2rem] p-6 sm:p-8">
          <div className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
          <div className="absolute bottom-8 right-8 hidden h-28 w-28 rounded-full border-[14px] border-accent/20 lg:block" aria-hidden="true" />
          <div className="relative">
            <AppLogo className="mb-6 h-14 w-14 animate-float" />
            {user?.displayName && <p className="mb-2 text-base font-semibold text-primary">Hola, {user.displayName}</p>}
            <h1 className="mb-4 max-w-2xl text-4xl leading-tight sm:text-5xl">Tu cocina guiada por IA</h1>
            <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
              Pide una receta concreta, aprovecha lo que tienes en la nevera y cocina con pasos claros, temporizadores y pistas utiles.
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-[auto_auto_1fr] sm:items-center">
              <PremiumButton asChild size="lg">
                <Link to="/generate"><Sparkles className="mr-2 h-5 w-5" />Generar receta</Link>
              </PremiumButton>
              <PremiumButton asChild size="lg" className="!bg-card !text-foreground !bg-none border border-border">
                <Link to="/saved"><BookMarked className="mr-2 h-5 w-5" />Mis recetas</Link>
              </PremiumButton>
              <div className="hidden justify-self-end rounded-2xl border border-accent/25 bg-accent/10 px-4 py-3 text-sm font-bold text-accent sm:block">
                <Trophy className="mr-2 inline h-4 w-4" />Modo cocinar con retos
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="group action-tile flex items-center gap-4 rounded-3xl p-4 stagger-in"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <span className={action.primary ? "flex h-12 w-12 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant" : "flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{action.title}</span>
                  <span className="block text-sm leading-5 text-muted-foreground">{action.description}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="surface-panel rounded-[2rem] p-5 sm:p-6">
        <div className="grid gap-4 md:grid-cols-3">
          {workflow.map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                  {index + 1}
                </span>
                <div>
                  <p className="mb-1 flex items-center gap-2 font-bold">
                    <Icon className="h-4 w-4 text-primary" />
                    {item.title}
                  </p>
                  <p className="text-sm leading-6 text-muted-foreground">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <SectionCard title="Lista de la compra" icon={<ShoppingBasket className="h-5 w-5" />}>
          <p className="mb-4 text-sm text-muted-foreground">Consulta, edita y marca ingredientes generados desde recetas o tu planner semanal.</p>
          <PremiumButton asChild className="w-full !bg-card !text-foreground !bg-none border border-border">
            <Link to="/shopping-list">Abrir lista de compra</Link>
          </PremiumButton>
        </SectionCard>
        <SectionCard title="Importar receta por URL" icon={<Upload className="h-5 w-5" />}>
          <p className="mb-4 text-sm text-muted-foreground">Pega una URL o texto de una receta externa y guárdala en NotCooked.</p>
          <PremiumButton asChild className="w-full !bg-card !text-foreground !bg-none border border-border">
            <Link to="/import">Importar receta</Link>
          </PremiumButton>
        </SectionCard>
        <SectionCard title="Plan semanal" icon={<CalendarDays className="h-5 w-5" />}>
          <p className="mb-4 text-sm text-muted-foreground">Organiza tus recetas y genera una lista de compra semanal consolidada.</p>
          <PremiumButton asChild className="w-full !bg-card !text-foreground !bg-none border border-border">
            <Link to="/planner">Abrir planner</Link>
          </PremiumButton>
        </SectionCard>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SectionCard title="IA culinaria" icon={<Wand2 className="h-5 w-5" />}>
          <p className="text-sm text-muted-foreground">Recetas reales y reproducibles con técnicas profesionales.</p>
        </SectionCard>
        <SectionCard title="Modo cocinar" icon={<ChefHat className="h-5 w-5" />}>
          <p className="text-sm text-muted-foreground">Paso a paso con temporizadores integrados.</p>
        </SectionCard>
        <SectionCard title="Tu colección" icon={<Clock className="h-5 w-5" />}>
          <p className="text-sm text-muted-foreground">Guarda recetas en tu cuenta y consúltalas cuando quieras.</p>
        </SectionCard>
      </div>
    </div>
  );
}
