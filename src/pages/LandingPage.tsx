import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  Clock3,
  Refrigerator,
  ShoppingBasket,
  Sparkles,
  Utensils,
} from "lucide-react";
import { Seo } from "@/components/Seo";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { APP_NAME, APP_TAGLINE } from "@/core/constants";

const workflow = [
  {
    title: "Dile qué tienes",
    description: "Ingredientes, restricciones, raciones y utensilios disponibles.",
    icon: Refrigerator,
  },
  {
    title: "Recibe una receta usable",
    description: "Pasos claros, tiempos, nutrición, sustituciones y lista de compra.",
    icon: Sparkles,
  },
  {
    title: "Cocina sin perderte",
    description: "Modo cocina con progreso, temporizadores y siguiente acción visible.",
    icon: ChefHat,
  },
];

const benefits = [
  "Recetas con lo que ya tienes en casa",
  "Restricciones y utensilios tenidos en cuenta",
  "Modo cocina paso a paso",
  "Análisis nutricional y raciones ajustables",
  "Planner, batch cooking y lista de compra",
  "Importación de recetas externas",
];

const examples = [
  "Pollo + curry cremoso",
  "Lentejas + guiso rápido",
  "Salmón + bowl con arroz",
  "Postre con merengue de limón",
];

export default function LandingPage() {
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: APP_NAME,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Web",
      description:
        "Asistente de cocina con IA para generar recetas, cocinar paso a paso, planificar menús y crear listas de compra.",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: APP_NAME,
      url: "https://notcookedai.vercel.app/",
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Seo
        title="NotCooked - Recetas con IA y cocina guiada paso a paso"
        description="Genera recetas con lo que tienes en casa, adapta restricciones, revisa la nutrición y cocina paso a paso con NotCooked."
        path="/"
        jsonLd={jsonLd}
      />

      <header className="border-b border-border/80 bg-card/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <AppLogo variant="wordmark" className="h-11 w-40 bg-transparent" />
            <span className="sr-only">{APP_NAME}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-muted-foreground md:flex">
            <a href="#como-funciona" className="hover:text-foreground">Cómo funciona</a>
            <a href="#funciones" className="hover:text-foreground">Funciones</a>
            <Link to="/pricing" className="hover:text-foreground">Precios</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild className="rounded-xl font-bold">
              <Link to="/login">Entrar</Link>
            </Button>
            <Button asChild className="rounded-xl bg-primary font-bold text-primary-foreground hover:bg-primary/90">
              <Link to="/register">Crear cuenta</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 sm:py-16 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:px-8">
          <div>
            <p className="mb-4 inline-flex rounded-full border border-primary/20 bg-secondary px-4 py-2 text-sm font-bold text-primary">
              {APP_TAGLINE}
            </p>
            <h1 className="max-w-4xl text-balance text-4xl font-black leading-[0.98] tracking-normal text-foreground sm:text-5xl lg:text-6xl">
              Cocina con lo que tienes, sin improvisar a ciegas
            </h1>
            <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
              NotCooked convierte ingredientes, restricciones y utensilios en recetas guiadas,
              nutrición clara, pasos accionables y lista de compra.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-2xl bg-primary px-6 font-bold text-primary-foreground shadow-elegant hover:bg-primary/90"
              >
                <Link to="/generate">
                  Probar generador
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-2xl border-border bg-card px-6 font-bold"
              >
                <Link to="/pricing">Ver Premium</Link>
              </Button>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-[2rem] border border-border bg-card p-5 shadow-soft">
              <div className="mb-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-primary">Receta inteligente</p>
                  <h2 className="text-2xl font-black">Cena en 28 minutos</h2>
                </div>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                  <Utensils className="h-6 w-6" />
                </span>
              </div>
              <div className="grid gap-3">
                {examples.map((example) => (
                  <div key={example} className="flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3">
                    <span className="font-semibold">{example}</span>
                    <Sparkles className="h-4 w-4 text-primary" />
                  </div>
                ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-secondary p-4">
                  <Clock3 className="mb-2 h-5 w-5 text-primary" />
                  <p className="text-sm font-bold">Tiempos</p>
                </div>
                <div className="rounded-2xl bg-secondary p-4">
                  <BookOpenCheck className="mb-2 h-5 w-5 text-primary" />
                  <p className="text-sm font-bold">Pasos</p>
                </div>
                <div className="rounded-2xl bg-secondary p-4">
                  <ShoppingBasket className="mb-2 h-5 w-5 text-primary" />
                  <p className="text-sm font-bold">Compra</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="como-funciona" className="border-y border-border bg-card">
          <div className="mx-auto grid max-w-7xl gap-4 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
            {workflow.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="rounded-[1.5rem] border border-border bg-background p-5">
                  <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-xl font-black">{item.title}</h3>
                  <p className="mt-2 leading-7 text-muted-foreground">{item.description}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section id="funciones" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div>
              <h2 className="text-3xl font-black leading-tight">Pensada para cocinar de verdad</h2>
              <p className="mt-4 leading-8 text-muted-foreground">
                No solo genera texto: organiza la receta para que puedas decidir, comprar y cocinar desde el móvil.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {benefits.map((benefit) => (
                <div key={benefit} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4 font-semibold">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
          <div className="rounded-[2rem] bg-primary p-6 text-primary-foreground sm:p-8 lg:flex lg:items-center lg:justify-between">
            <div>
              <h2 className="text-3xl font-black">Empieza con una receta ahora</h2>
              <p className="mt-2 max-w-2xl text-primary-foreground/90">
                Crea una cuenta y guarda tus recetas, preferencias, planner y lista de compra.
              </p>
            </div>
            <Button asChild size="lg" variant="secondary" className="mt-6 h-12 rounded-2xl font-black lg:mt-0">
              <Link to="/register">Crear cuenta gratis</Link>
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
