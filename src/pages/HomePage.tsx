import { Link } from "react-router-dom";
import { Sparkles, BookMarked, ChefHat, Clock, Wand2 } from "lucide-react";
import { PremiumButton } from "@/components/PremiumButton";
import { SectionCard } from "@/components/SectionCard";
import { useAuthStore } from "@/features/auth/authStore";

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  return (
    <div className="space-y-10">
      <section className="text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-3xl gradient-primary text-primary-foreground shadow-elegant">
          <ChefHat className="h-8 w-8" />
        </div>
        <h1 className="mb-3 text-4xl sm:text-5xl">Hola{user?.displayName ? `, ${user.displayName}` : ""} 👋</h1>
        <p className="mx-auto max-w-xl text-lg text-muted-foreground">Genera recetas adaptadas a tus ingredientes, utensilios y restricciones. Cocina paso a paso y guarda tus favoritas.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <PremiumButton asChild size="lg"><Link to="/generate"><Sparkles className="mr-2 h-5 w-5" />Nueva receta</Link></PremiumButton>
          <PremiumButton asChild size="lg" className="!bg-card !text-foreground !bg-none border border-border"><Link to="/saved"><BookMarked className="mr-2 h-5 w-5" />Mis recetas</Link></PremiumButton>
        </div>
      </section>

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