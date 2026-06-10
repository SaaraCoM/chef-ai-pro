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
  { to: "/generate", title: "Pedir receta con IA", description: "Escribe tu antojo y la IA lo crea paso a paso.", icon: Sparkles, primary: true },
  { to: "/fridge", title: "Cocinar con mi nevera", description: "Aprovecha ingredientes que ya tienes a mano.", icon: Refrigerator },
  { to: "/shopping-list", title: "Lista de compra", description: "Revisa y marca ingredientes pendientes.", icon: ShoppingBasket },
  { to: "/import", title: "Importar receta", description: "Convierte URL o texto en receta guiada.", icon: Upload },
];

const workflow = [
  { title: "Genera", description: "Pide un plato concreto o parte de ingredientes.", icon: Wand2 },
  { title: "Ajusta", description: "Raciones, utensilios y restricciones claras.", icon: ListChecks },
  { title: "Cocina", description: "Sigue retos guiados con temporizadores.", icon: Timer },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="space-y-8 pb-10">
      <Seo
        title="NotCooked - Genera recetas con IA"
        description="Tu chef personal con IA: genera recetas, ajusta raciones, cocina paso a paso y exporta a PDF. Recetas adaptadas a tus ingredientes y restricciones."
        path="/"
      />

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)] lg:items-stretch">
        <div className="bg-white relative overflow-hidden rounded-[2rem] p-8 sm:p-10 border border-gray-100 shadow-sm">
          <div className="absolute -right-12 -top-14 h-44 w-44 rounded-full bg-[#ff5a1f]/10 blur-3xl" aria-hidden="true" />
          <div className="relative z-10">
            {user?.displayName && <p className="mb-3 text-sm font-bold text-[#ff5a1f] uppercase tracking-wider">Hola, {user.displayName}</p>}
            <h1 className="mb-4 max-w-2xl text-4xl leading-tight sm:text-5xl md:text-[3.5rem] font-serif font-bold text-[#333]">Tu cocina <br/>guiada por IA</h1>
            <p className="max-w-xl text-lg leading-relaxed text-gray-500 mb-8">
              Pide una receta concreta, aprovecha lo que tienes en la nevera y cocina con retos paso a paso, temporizadores y pistas útiles.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <PremiumButton asChild size="lg" className="rounded-full bg-[#ff5a1f] text-white hover:bg-[#ff4500] shadow-sm font-bold px-8">
                <Link to="/generate"><Sparkles className="mr-2 h-5 w-5" />Crear receta</Link>
              </PremiumButton>
              <PremiumButton asChild size="lg" className="rounded-full bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 font-bold px-8">
                <Link to="/saved"><BookMarked className="mr-2 h-5 w-5" />Ver guardadas</Link>
              </PremiumButton>
            </div>
            
            <div className="mt-8 inline-flex items-center gap-2 rounded-2xl bg-orange-50 border border-orange-100 px-4 py-2 text-sm font-bold text-orange-600">
              <Trophy className="h-4 w-4" /> Modo cocinar con retos gamificados
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {quickActions.map((action, index) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="group flex items-center gap-4 rounded-[1.5rem] p-4 bg-white border border-gray-100 shadow-sm transition-all hover:-translate-y-1 hover:border-[#ff5a1f]/30 hover:shadow-md"
              >
                <span className={action.primary ? "flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.1rem] bg-[#ff5a1f] text-white shadow-sm" : "flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.1rem] bg-[#fff2ec] text-[#ff5a1f]"}>
                  <Icon className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-[#333] mb-0.5">{action.title}</span>
                  <span className="block text-sm leading-tight text-gray-500">{action.description}</span>
                </span>
                <ArrowRight className="h-5 w-5 text-gray-300 transition-transform group-hover:translate-x-1 group-hover:text-[#ff5a1f]" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="bg-white rounded-[2rem] p-6 sm:p-8 border border-gray-100 shadow-sm">
        <h3 className="font-bold text-xl mb-6 flex items-center gap-2"><ChefHat className="h-6 w-6 text-[#ff5a1f]"/> Cómo funciona NotCooked</h3>
        <div className="grid gap-6 md:grid-cols-3">
          {workflow.map((item, index) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex gap-4 p-4 rounded-2xl bg-[#fcfcfb] border border-gray-100">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white border border-gray-200 text-[#ff5a1f] font-bold text-lg shadow-sm">
                  {index + 1}
                </span>
                <div>
                  <p className="mb-1 flex items-center gap-2 font-bold text-[#333]">
                    <Icon className="h-4 w-4 text-[#ff5a1f]" />
                    {item.title}
                  </p>
                  <p className="text-sm leading-relaxed text-gray-500">{item.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 sm:grid-cols-3">
        <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm flex flex-col">
          <div className="flex items-center gap-2 font-bold text-lg mb-2 text-[#333]">
            <ShoppingBasket className="h-5 w-5 text-[#ff5a1f]" /> Lista de compra
          </div>
          <p className="mb-6 text-sm text-gray-500 flex-1">Consulta, edita y marca ingredientes generados desde recetas o tu planner semanal.</p>
          <Link to="/shopping-list" className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-gray-50 text-gray-700 font-bold hover:bg-gray-100 transition-colors">
            Abrir lista
          </Link>
        </div>
        
        <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm flex flex-col">
          <div className="flex items-center gap-2 font-bold text-lg mb-2 text-[#333]">
            <Upload className="h-5 w-5 text-[#ff5a1f]" /> Importar receta
          </div>
          <p className="mb-6 text-sm text-gray-500 flex-1">Pega una URL o texto de una receta externa y guárdala en NotCooked con formato interactivo.</p>
          <Link to="/import" className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-gray-50 text-gray-700 font-bold hover:bg-gray-100 transition-colors">
            Importar ahora
          </Link>
        </div>
        
        <div className="bg-white rounded-[1.5rem] p-6 border border-gray-100 shadow-sm flex flex-col">
          <div className="flex items-center gap-2 font-bold text-lg mb-2 text-[#333]">
            <CalendarDays className="h-5 w-5 text-[#ff5a1f]" /> Plan semanal
          </div>
          <p className="mb-6 text-sm text-gray-500 flex-1">Organiza tus recetas para toda la semana y genera una lista de compra unificada al instante.</p>
          <Link to="/planner" className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-gray-50 text-gray-700 font-bold hover:bg-gray-100 transition-colors">
            Abrir planner
          </Link>
        </div>
      </div>
    </div>
  );
}
