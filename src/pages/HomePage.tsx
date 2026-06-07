import { Link } from "react-router-dom";
import { Sparkles, BookMarked, ChefHat, Clock, Wand2, ShoppingBasket, Upload, CalendarDays } from "lucide-react";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { useAuthStore } from "@/features/auth/authStore";
import { Seo } from "@/components/Seo";

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="space-y-10">
      <Seo
        title="NotCooked — Genera recetas con IA"
        description="Tu chef personal con IA: genera recetas, ajusta raciones, cocina paso a paso y exporta a PDF. Recetas adaptadas a tus ingredientes y restricciones."
        path="/"
      />
      <section className="text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-3xl gradient-primary text-primary-foreground shadow-elegant">
          <ChefHat className="h-8 w-8" />
        </div>
        <h1 className="mb-3 text-4xl sm:text-5xl">Genera tus recetas con IA</h1>
        {user?.displayName && (
          <p className="mb-2 text-base text-muted-foreground">Hola, {user.displayName} 👋</p>
        )}
        <p className="mx-auto max-w-xl text-lg text-muted-foreground">Genera recetas adaptadas a tus ingredientes, utensilios y restricciones. Cocina paso a paso y guarda tus favoritas.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <PremiumButton asChild size="lg"><Link to="/generate"><Sparkles className="mr-2 h-5 w-5" />Nueva receta</Link></PremiumButton>
          <PremiumButton asChild size="lg" className="!bg-card !text-foreground !bg-none border border-border"><Link to="/saved"><BookMarked className="mr-2 h-5 w-5" />Mis recetas</Link></PremiumButton>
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
          <p className="mb-4 text-sm text-muted-foreground">Pega una URL o texto de una receta externa y guardala en NotCooked.</p>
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
