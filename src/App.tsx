import { useEffect } from "react";
import { LanguageBridge } from "@/components/LanguageBridge";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { BrowserRouter } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppRouter } from "@/app/router";
import { useAuthStore } from "@/features/auth/authStore";
import { isConfigured } from "@/core/env";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { AnalyticsBridge } from "@/components/AnalyticsBridge";

const queryClient = new QueryClient();

function MissingSupabaseConfigView() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <section className="w-full max-w-xl rounded-2xl border border-border bg-card p-6 shadow-elegant">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="mb-3 text-2xl font-semibold">Supabase configuration is missing</h1>
        <p className="text-sm leading-6 text-muted-foreground">
          The app cannot start because this preview is missing the public Supabase variables.
          Add them in Vercel for the Preview and Production environments, then redeploy.
        </p>
        <div className="mt-5 rounded-xl border border-border bg-muted/50 p-4 text-sm">
          <p className="mb-2 font-medium">Required variables:</p>
          <ul className="space-y-1 font-mono text-xs text-muted-foreground">
            <li>VITE_SUPABASE_URL</li>
            <li>VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_ANON_KEY</li>
            <li>VITE_SUPABASE_PROJECT_ID (optional)</li>
          </ul>
        </div>
      </section>
    </main>
  );
}

function ConfiguredApp() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => {
    init();
  }, [init]);

  return (
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <AnalyticsBridge />
            <LanguageBridge />
            <AppRouter />
          </BrowserRouter>
          <SpeedInsights />
        </TooltipProvider>
      </LanguageProvider>
    </QueryClientProvider>
  );
}

const App = () => (isConfigured ? <ConfiguredApp /> : <MissingSupabaseConfigView />);

export default App;
