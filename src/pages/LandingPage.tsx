import { useTranslation } from "@/i18n/LanguageProvider";
import { publicCopy } from "@/i18n/publicCopy";
import { useEffect } from "react";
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
import { analyticsService } from "@/services/analyticsService";

const workflow = [
  {
    title: "Describe your kitchen",
    description: "Ingredients, dietary needs, servings and available tools.",
    icon: Refrigerator,
  },
  {
    title: "Get an actionable recipe",
    description: "Clear steps, timing, nutrition, substitutions and a shopping list.",
    icon: Sparkles,
  },
  {
    title: "Cook with guidance",
    description: "Cooking mode with progress, timers and a clear next action.",
    icon: ChefHat,
  },
];

const benefits = [
  "Recipes made from what you already have",
  "Dietary needs and kitchen tools considered",
  "Step-by-step cooking mode",
  "Nutrition analysis and adjustable servings",
  "AI meal planner and shopping lists",
  "Recipe import from text, links or photos",
];

const examples = [
  "Creamy chicken curry",
  "Quick lentil stew",
  "Salmon rice bowl",
  "Fresh lemon dessert",
];

export default function LandingPage() {
  const { language, setLanguage } = useTranslation();
  const localize = (value: string) => publicCopy(value, language);
  useEffect(() => {
    analyticsService.capture("landing_viewed", { user_state: "anonymous" });
  }, []);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: APP_NAME,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Web",
      description:
        "AI cooking assistant for generating recipes, guided cooking, meal planning and shopping lists.",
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
        title={localize("NotCooked — AI recipes and guided cooking")}
        description={localize("Turn ingredients and shared social recipes into personalized recipes, shopping lists and clear cooking steps.")}
        path="/"
        jsonLd={jsonLd}
      />

      <header className="sticky top-0 z-40 border-b border-border/80 bg-card/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <AppLogo variant="wordmark" className="h-9 w-28 bg-transparent sm:h-11 sm:w-40" />
            <span className="sr-only">{APP_NAME}</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-semibold text-muted-foreground md:flex">
            <a href="#workflow" className="hover:text-foreground">{localize("How it works")}</a>
            <a href="#features" className="hover:text-foreground">{localize("Features")}</a>
            <a href="#contacto" className="hover:text-foreground">{localize("Contact")}</a>
            <Link to="/pricing" className="hover:text-foreground">{localize("Pricing")}</Link>
          </nav>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="public-language">{language === "es" ? "Idioma" : "Language"}</label>
            <select id="public-language" value={language === "es" ? "es" : "en"} onChange={(event) => setLanguage(event.target.value === "es" ? "es" : "en")}
              className="min-h-11 rounded-lg border border-input bg-background px-2 text-sm focus-visible:outline focus-visible:outline-2">
              <option value="en">English</option><option value="es">Español</option>
            </select>
            <Button variant="ghost" size="sm" asChild className="px-2 font-bold sm:px-3">
              <Link to="/login" state={{ from: { pathname: "/app" } }}>{localize("Sign in")}</Link>
            </Button>
            <Button size="sm" asChild className="bg-primary px-3 font-bold text-primary-foreground hover:bg-primary/90 sm:px-4">
              <Link to="/register" state={{ from: { pathname: "/app" } }}>{localize("Create account")}</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="workbench">
          <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_0.92fr] lg:items-center lg:px-8">
            <div>
              <p className="mb-5 inline-flex border-b-2 border-primary pb-1 text-sm font-black text-primary">
                {localize(APP_TAGLINE)}
              </p>
              <h1 className="max-w-4xl text-balance text-5xl font-black leading-[0.96] tracking-normal text-foreground sm:text-6xl lg:text-7xl">{localize("Everyday cooking, sorted before you turn on the heat")}</h1>
              <p className="mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">{localize("NotCooked turns ingredients, dietary needs, kitchen tools and shared recipes into one practical flow: decide, shop, cook and save.")}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-12 bg-primary px-6 font-bold text-primary-foreground shadow-elegant hover:bg-primary/90">
                  <Link to="/login" state={{ from: { pathname: "/generate" } }}>{localize("Try the recipe generator")}<ArrowRight className="h-5 w-5" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-6 font-bold">
                  <Link to="/pricing">{localize("View Premium")}</Link>
                </Button>
              </div>
            </div>

            <div className="border-y border-border/80 bg-card/78 p-5 sm:p-6 lg:border lg:bg-card">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-primary">{localize("Kitchen workspace")}</p>
                  <h2 className="mt-1 text-2xl font-black">{localize("Dinner sorted in 28 min")}</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{localize("Practical ideas with timing, tools and shopping connected.")}</p>
                </div>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-foreground text-background">
                  <Utensils className="h-6 w-6" />
                </span>
              </div>
              <div className="divide-y divide-border/80">
                {examples.map((example) => (
                  <div key={localize(example)} className="flex items-center justify-between py-4">
                    <span className="font-semibold">{localize(example)}</span>
                    <Sparkles className="h-4 w-4 text-primary" />
                  </div>
                ))}
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {[
                  { icon: Clock3, label: "Timing" },
                  { icon: BookOpenCheck, label: "Steps" },
                  { icon: ShoppingBasket, label: "Shopping" },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={localize(item.label)} className="flex items-center gap-2 border-t border-border/80 pt-3 text-sm font-black">
                      <Icon className="h-5 w-5 text-primary" />
                      <span>{localize(item.label)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="page-band">
          <h2 className="sr-only">{localize("How NotCooked works")}</h2>
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
            {workflow.map((item) => {
              const Icon = item.icon;
              return (
                <article key={localize(item.title)} className="flex gap-4">
                  <span className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <h3 className="text-xl font-black">{localize(item.title)}</h3>
                    <p className="mt-2 leading-7 text-muted-foreground">{localize(item.description)}</p>
                  </span>
                </article>
              );
            })}
          </div>
        </section>

        <section id="features" className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[0.78fr_1.22fr] lg:px-8">
          <div>
            <h2 className="text-4xl font-black leading-tight">{localize("Built for real cooking")}</h2>
            <p className="mt-4 leading-8 text-muted-foreground">{localize("The AI does more than produce a polished answer. Every result becomes practical cooking actions you can review, save and reuse.")}</p>
          </div>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {benefits.map((benefit) => (
              <div key={localize(benefit)} className="flex items-start gap-3 border-b border-border/80 pb-4 font-semibold">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                <span>{localize(benefit)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 border-y border-border/80 bg-foreground p-6 text-background sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <h2 className="text-3xl font-black">{localize("Start with a recipe now")}</h2>
              <p className="mt-2 max-w-2xl text-background/78">{localize("Create an account to save recipes, preferences, meal plans and shopping lists.")}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="h-12 bg-primary font-black text-primary-foreground hover:bg-primary/90">
                <Link to="/register" state={{ from: { pathname: "/app" } }}>{localize("Create a free account")}</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 border-background/30 bg-transparent font-black text-background hover:bg-background hover:text-foreground">
                <Link to="/login" state={{ from: { pathname: "/import" } }}>
                  <Upload className="h-4 w-4" />{localize("Import a recipe")}</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <AppFooter />
    </div>
  );
}
