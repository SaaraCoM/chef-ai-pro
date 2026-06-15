import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, ChefHat, Clock3, Refrigerator, Sparkles } from "lucide-react";
import { Seo } from "@/components/Seo";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";

type SeoPage = {
  slug: string;
  title: string;
  description: string;
  h1: string;
  intro: string;
  ideas: string[];
};

const pages: SeoPage[] = [
  {
    slug: "recetas-con-pollo",
    title: "Recetas con pollo - Ideas rápidas con IA | NotCooked",
    description: "Genera recetas con pollo adaptadas a tus ingredientes, raciones, restricciones y utensilios disponibles.",
    h1: "Recetas con pollo adaptadas a tu cocina",
    intro: "Dile a NotCooked qué tienes junto al pollo y recibe una receta clara, con pasos, tiempos y nutrición.",
    ideas: ["Pollo al curry cremoso", "Pollo con arroz y verduras", "Tacos de pollo rápidos"],
  },
  {
    slug: "recetas-rapidas",
    title: "Recetas rápidas con IA | NotCooked",
    description: "Encuentra recetas rápidas para cocinar con lo que tienes en casa y seguirlas paso a paso desde el móvil.",
    h1: "Recetas rápidas para días con poco tiempo",
    intro: "Genera cenas y comidas sencillas con tiempos realistas, utensilios disponibles y lista de compra opcional.",
    ideas: ["Pasta ligera con calabacín", "Bowl de salmón con arroz", "Garbanzos salteados"],
  },
  {
    slug: "recetas-sin-gluten",
    title: "Recetas sin gluten con IA | NotCooked",
    description: "Crea recetas sin gluten con ingredientes disponibles, sustituciones y pasos fáciles de seguir.",
    h1: "Recetas sin gluten sin complicarte",
    intro: "Marca la restricción sin gluten y deja que NotCooked adapte ingredientes, técnicas y alternativas.",
    ideas: ["Arroz meloso con verduras", "Tortilla completa", "Pollo con patatas al horno"],
  },
  {
    slug: "batch-cooking-semanal",
    title: "Batch cooking semanal con IA | NotCooked",
    description: "Organiza una sesión de batch cooking semanal con recetas, tiempos, preparación y lista de compra.",
    h1: "Batch cooking semanal con menos decisiones",
    intro: "Planifica varias comidas, agrupa preparaciones y cocina de forma más eficiente para toda la semana.",
    ideas: ["Bases de arroz y legumbres", "Proteínas preparadas", "Verduras listas para combinar"],
  },
  {
    slug: "menu-semanal-saludable",
    title: "Menú semanal saludable con IA | NotCooked",
    description: "Crea un menú semanal saludable con recetas adaptadas a tus preferencias y restricciones alimentarias.",
    h1: "Menú semanal saludable sin empezar desde cero",
    intro: "Combina recetas, raciones, restricciones y lista de compra en un flujo pensado para cocinar en casa.",
    ideas: ["Comidas altas en proteína", "Cenas ligeras", "Lista de compra agrupada"],
  },
  {
    slug: "recetas-vegetarianas",
    title: "Recetas vegetarianas con IA | NotCooked",
    description: "Genera recetas vegetarianas adaptadas a tus ingredientes, utensilios, raciones y objetivos nutricionales.",
    h1: "Recetas vegetarianas pensadas para lo que tienes",
    intro: "Combina legumbres, verduras, cereales y lacteos opcionales en recetas claras con pasos y nutricion.",
    ideas: ["Garbanzos con verduras", "Pasta cremosa de calabacin", "Tortilla vegetal"],
  },
  {
    slug: "recetas-air-fryer",
    title: "Recetas para air fryer con IA | NotCooked",
    description: "Crea recetas para air fryer con tiempos claros, ingredientes disponibles y alternativas si no tienes freidora de aire.",
    h1: "Recetas para air fryer sin calcular a ojo",
    intro: "Indica que tienes air fryer y NotCooked ajusta tiempos, temperatura, cantidades y pasos para cocinar mejor.",
    ideas: ["Pollo crujiente", "Patatas especiadas", "Verduras asadas"],
  },
  {
    slug: "cenas-saludables",
    title: "Cenas saludables con IA | NotCooked",
    description: "Prepara cenas saludables con ingredientes reales, restricciones alimentarias y analisis nutricional.",
    h1: "Cenas saludables para cerrar el dia sin improvisar",
    intro: "Genera cenas ligeras o completas segun tu hambre, tiempo, utensilios y preferencias alimentarias.",
    ideas: ["Salmon con arroz", "Ensalada templada de garbanzos", "Crema de verduras con huevo"],
  },
];

export default function SeoRecipePage() {
  const { slug = "" } = useParams();
  const page = pages.find((item) => item.slug === slug) ?? pages[0];
  const path = `/guias/${page.slug}`;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: page.h1,
      description: page.description,
      url: `https://notcookedai.vercel.app${path}`,
      isPartOf: {
        "@type": "WebSite",
        name: "NotCooked",
        url: "https://notcookedai.vercel.app",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: page.h1,
      itemListElement: page.ideas.map((idea, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: idea,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: page.h1,
      description: page.description,
      step: [
        { "@type": "HowToStep", name: "Indica tus ingredientes", text: "Escribe el plato o los ingredientes que tienes disponibles." },
        { "@type": "HowToStep", name: "Ajusta restricciones", text: "Marca raciones, utensilios y restricciones alimentarias." },
        { "@type": "HowToStep", name: "Cocina paso a paso", text: "Sigue la receta generada con tiempos, pasos y analisis nutricional." },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Seo title={page.title} description={page.description} path={path} jsonLd={jsonLd} type="article" />
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3">
            <AppLogo variant="wordmark" className="h-10 w-36 bg-transparent" />
          </Link>
          <Button asChild className="rounded-xl bg-primary font-bold text-primary-foreground hover:bg-primary/90">
            <Link to="/generate">Crear receta</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <section className="grid gap-8 lg:grid-cols-[1fr_0.8fr] lg:items-start">
          <div>
            <p className="mb-4 inline-flex rounded-full bg-secondary px-4 py-2 text-sm font-bold text-primary">
              Guía de cocina con IA
            </p>
            <h1 className="max-w-3xl text-balance text-4xl font-black leading-tight sm:text-5xl">{page.h1}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">{page.intro}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12 rounded-2xl bg-primary font-bold text-primary-foreground">
                <Link to="/generate">
                  Generar mi receta
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 rounded-2xl bg-card font-bold">
                <Link to="/register">Guardar recetas</Link>
              </Button>
            </div>
          </div>
          <aside className="rounded-[2rem] border border-border bg-card p-5 shadow-soft">
            <h2 className="mb-4 flex items-center gap-2 text-xl font-black">
              <Sparkles className="h-5 w-5 text-primary" />
              Ideas para empezar
            </h2>
            <div className="grid gap-3">
              {page.ideas.map((idea) => (
                <div key={idea} className="flex items-center gap-3 rounded-2xl bg-background p-4 font-semibold">
                  <CheckCircle2 className="h-5 w-5 text-accent" />
                  {idea}
                </div>
              ))}
            </div>
          </aside>
        </section>

        <section className="mt-12 grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-border bg-card p-5">
            <Refrigerator className="mb-3 h-6 w-6 text-primary" />
            <h3 className="font-black">Ingredientes reales</h3>
            <p className="mt-2 leading-7 text-muted-foreground">Parte de lo que tienes y evita compras innecesarias.</p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-5">
            <Clock3 className="mb-3 h-6 w-6 text-primary" />
            <h3 className="font-black">Tiempos claros</h3>
            <p className="mt-2 leading-7 text-muted-foreground">Recetas con preparación, cocción y pasos accionables.</p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-5">
            <ChefHat className="mb-3 h-6 w-6 text-primary" />
            <h3 className="font-black">Modo cocina</h3>
            <p className="mt-2 leading-7 text-muted-foreground">Sigue la receta desde el móvil con una guía práctica.</p>
          </article>
        </section>
      </main>
    </div>
  );
}
