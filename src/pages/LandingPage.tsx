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
  Upload,
  Utensils,
} from "lucide-react";
import { Seo } from "@/components/Seo";
import { AppLogo } from "@/components/AppLogo";
import { AppFooter } from "@/components/AppFooter";
import { Button } from "@/components/ui/button";
import { APP_NAME, APP_TAGLINE } from "@/core/constants";

const workflow = [
  {
    title: "Describe tu cocina",
    description: "Ingredientes, restricciones, raciones y utensilios disponibles.",
    icon: Refrigerator,
  },
  {
    title: "Recibe una receta accionable",
    description: "Pasos claros, tiempos, nutricion, sustituciones y lista de compra.",
    icon: Sparkles,
  },
  {
    title: "Cocina con guia",
    description: "Modo cocina con progreso, temporizadores y siguiente accion visible.",
    icon: ChefHat,
  },
];

const benefits = [
  "Recetas con lo que ya tienes en casa",
  "Restricciones y utensilios tenidos en cuenta",
  "Modo cocina paso a paso",
  "Analisis nutricional y raciones ajustables",
  "Planner, batch cooking y lista de compra",
  "Importacion de recetas desde texto, enlace o foto",
];

const examples = [
  "Pollo al curry cremoso",
  "Lentejas rapidas",
  "Salmon con arroz",
  "Postre de limon",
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
        "Asistente de cocina con IA para generar recetas, cocinar paso a paso, planificar menus y crear listas de compra.",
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
        description="Genera recetas con lo que tienes en casa, adapta restricciones, revisa la nutricion y cocina paso a paso con NotCooked."
        path="/"
        jsonLd={jsonLd}
      />

      <header className="sticky top-0 z-40 border-b border-border/80 bg-card/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <AppLogo variant="wordmark" className="h-11 w-40 bg-transparent" />
            <span className="sr-only">{APP_NAME}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-muted-foreground md:flex">
            <a href="#flujo" className="hover:text-foreground">Flujo</a>
            <a href="#funciones" className="hover:text-foreground">Funciones</a>
            <a href="#contacto" className="hover:text-foreground">Contacto</a>
            <Link to="/pricing" className="hover:text-foreground">Precios</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild className="font-bold">
              <Link to="/login" state={{ from: { pathname: "/app" } }}>Entrar</Link>
            </Button>
            <Button asChild className="bg-primary font-bold text-primary-foreground hover:bg-primary/90">
              <Link to="/register" state={{ from: { pathname: "/app" } }}>Crear cuenta</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="workbench">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_0.92fr] lg:items-center lg:px-8">
            <div>
              <p className="mb-5 inline-flex border-b-2 border-primary pb-1 text-sm font-black text-primary">
                {APP_TAGLINE}
              </p>
              <h1 className="max-w-4xl text-balance text-5xl font-black leading-[0.96] tracking-normal text-foreground sm:text-6xl lg:text-7xl">
                La cocina diaria, ordenada antes de encender el fuego
              </h1>
              <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">
                NotCooked transforma ingredientes, restricciones, utensilios y recetas externas
                en un flujo completo: decidir, comprar, cocinar y guardar.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-12 bg-primary px-6 font-bold text-primary-foreground shadow-elegant hover:bg-primary/90">
                  <Link to="/generate">
                    Probar generador
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-6 font-bold">
                  <Link to="/pricing">Ver Premium</Link>
                </Button>
              </div>
            </div>

            <div className="border-y border-border/80 bg-card/78 p-5 sm:p-6 lg:border lg:bg-card">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-primary">Mesa de cocina</p>
                  <h2 className="mt-1 text-2xl font-black">Cena resuelta en 28 min</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Ideas reales con tiempos, utensilios y compra conectados.
                  </p>
                </div>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-foreground text-background">
                  <Utensils className="h-6 w-6" />
                </span>
              </div>
              <div className="divide-y divide-border/80">
                {examples.map((example) => (
                  <div key={example} className="flex items-center justify-between py-4">
                    <span className="font-semibold">{example}</span>
                    <Sparkles className="h-4 w-4 text-primary" />
                  </div>
                ))}
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {[
                  { icon: Clock3, label: "Tiempos" },
                  { icon: BookOpenCheck, label: "Pasos" },
                  { icon: ShoppingBasket, label: "Compra" },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.label} className="flex items-center gap-2 border-t border-border/80 pt-3 text-sm font-black">
                      <Icon className="h-5 w-5 text-primary" />
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="flujo" className="page-band">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
            {workflow.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="flex gap-4">
                  <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <h3 className="text-xl font-black">{item.title}</h3>
                    <p className="mt-2 leading-7 text-muted-foreground">{item.description}</p>
                  </span>
                </article>
              );
            })}
          </div>
        </section>

        <section id="funciones" className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[0.78fr_1.22fr] lg:px-8">
          <div>
            <h2 className="text-4xl font-black leading-tight">Pensada para cocinar de verdad</h2>
            <p className="mt-4 leading-8 text-muted-foreground">
              La IA no se queda en una respuesta bonita. Cada resultado se convierte en acciones
              de cocina que puedes revisar, guardar y reutilizar.
            </p>
          </div>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {benefits.map((benefit) => (
              <div key={benefit} className="flex items-start gap-3 border-b border-border/80 pb-4 font-semibold">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                <span>{benefit}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 border-y border-border/80 bg-foreground p-6 text-background sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <h2 className="text-3xl font-black">Empieza con una receta ahora</h2>
              <p className="mt-2 max-w-2xl text-background/78">
                Crea una cuenta y guarda tus recetas, preferencias, planner y lista de compra.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12 bg-primary font-black text-primary-foreground hover:bg-primary/90">
                <Link to="/register" state={{ from: { pathname: "/app" } }}>Crear cuenta gratis</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 border-background/30 bg-transparent font-black text-background hover:bg-background hover:text-foreground">
                <Link to="/import">
                  <Upload className="h-4 w-4" />
                  Importar una receta
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <AppFooter />
    </div>
  );
}
