import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { BrowserRouter } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppRouter } from "@/app/router";
import { useAuthStore } from "@/features/auth/authStore";
import { isConfigured } from "@/core/env";

const queryClient = new QueryClient();

function CreatorWatermark() {
  return (
    <div
      className="pointer-events-none fixed bottom-4 left-4 z-30 hidden items-center gap-3 rounded-2xl border border-primary/20 bg-[#FFF7EF]/95 px-3 py-2 text-foreground shadow-soft backdrop-blur-md lg:flex"
      aria-hidden="true"
    >
      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-soft">
        <AppLogo className="h-9 w-9 rounded-xl shadow-none" imageClassName="p-1" />
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#FFF7EF] bg-primary" />
      </span>
      <span className="leading-tight">
        <span className="block text-[11px] font-bold text-primary">Diseño y desarrollo</span>
        <span className="block text-sm font-extrabold">Sara Castellano Mateos</span>
      </span>
    </div>
  );
}

function MissingSupabaseConfigView() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <section className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-elegant">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mb-3 text-2xl font-semibold">Falta configurar Supabase</h1>
        <p className="text-sm leading-6 text-muted-foreground">
          La app no puede arrancar porque esta Preview no tiene las variables públicas de Supabase.
          Añádelas en Vercel para los entornos Preview y Production y vuelve a desplegar.
        </p>
        <div className="mt-5 rounded-xl border border-border bg-muted/50 p-4 text-sm">
          <p className="mb-2 font-medium">Variables necesarias:</p>
          <ul className="space-y-1 font-mono text-xs text-muted-foreground">
            <li>VITE_SUPABASE_URL</li>
            <li>VITE_SUPABASE_PUBLISHABLE_KEY o VITE_SUPABASE_ANON_KEY</li>
            <li>VITE_SUPABASE_PROJECT_ID opcional</li>
          </ul>
        </div>
      </section>
    </main>
  );
}

function ConfiguredApp() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { init(); }, [init]);
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <CreatorWatermark />
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
        <SpeedInsights />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

const App = () => (isConfigured ? <ConfiguredApp /> : <MissingSupabaseConfigView />);

export default App;
