import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookMarked,
  CalendarDays,
  ChefHat,
  Clock,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";

const quickActions = [
  { to: "/generate", title: "Nueva receta", description: "Genera una receta desde cero.", icon: Sparkles, primary: true },
  { to: "/fridge", title: "Cocinar con mi nevera", description: "Usa ingredientes que ya tienes.", icon: Refrigerator },
  { to: "/shopping-list", title: "Lista de la compra", description: "Revisa y marca ingredientes.", icon: ShoppingBasket },
  { to: "/import", title: "Importar receta", description: "Convierte URL o texto en receta.", icon: Upload },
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

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-stretch">
        <div className="glass relative overflow-hidden rounded-2xl p-6 sm:p-8">
          <div className="absolute right-6 top-6 hidden h-24 w-24 rounded-full border border-primary/20 sm:block animate-soft-pulse" />
          <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant animate-float">
            <ChefHat className="h-7 w-7" />
          </div>
          <h1 className="mb-3 max-w-2xl text-4xl sm:text-5xl">Tu cocina organizada con IA</h1>
          {user?.displayName && <p className="mb-2 text-base text-muted-foreground">Hola, {user.displayName}</p>}
          <p className="max-w-xl text-lg text-muted-foreground">
            Genera recetas adaptadas a tus ingredientes, utensilios y restricciones. Cocina paso a paso, guarda tus
            favoritas y transforma recetas en listas de compra.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <PremiumButton asChild size="lg">
              <Link to="/generate"><Sparkles className="mr-2 h-5 w-5" />Nueva receta</Link>
            </PremiumButton>
            <PremiumButton asChild size="lg" className="!bg-card !text-foreground !bg-none border border-border">
              <Link to="/saved"><BookMarked className="mr-2 h-5 w-5" />Mis recetas</Link>
            </PremiumButton>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="group glass flex items-center gap-4 rounded-2xl p-4 transition-all hover:-translate-y-1 hover:shadow-elegant stagger-in"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <span className={action.primary ? "flex h-11 w-11 items-center justify-center rounded-xl gradient-primary text-primary-foreground" : "flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"}>
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{action.title}</span>
                  <span className="block text-sm text-muted-foreground">{action.description}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
              </Link>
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
