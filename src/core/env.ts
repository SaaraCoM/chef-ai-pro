// Fallbacks publicos (anon key / URL) para que el build desplegado siga
// arrancando si la plataforma no inyecta las variables VITE_*.
const FALLBACK_SUPABASE_URL = "https://fotnuzhwlhjujyqzbvhv.supabase.co";
const FALLBACK_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZvdG51emh3bGhqdWp5cXpidmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk2Mzc5OTgsImV4cCI6MjA5NTIxMzk5OH0.hTKjvDfZeRvb8maA9CeJvOnWwZdxH1tVXjXl1z_NXb0";
const FALLBACK_SUPABASE_PROJECT_ID = "fotnuzhwlhjujyqzbvhv";

export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL,
  supabaseAnonKey:
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || FALLBACK_SUPABASE_ANON_KEY,
  supabaseProjectId:
    import.meta.env.VITE_SUPABASE_PROJECT_ID || FALLBACK_SUPABASE_PROJECT_ID,
};

export const isConfigured = !!(env.supabaseUrl && env.supabaseAnonKey);

if (import.meta.env.DEV && !import.meta.env.VITE_SUPABASE_URL) {
  console.warn(
    "[env] No se ha definido VITE_SUPABASE_URL. Se usara el proyecto Supabase publico de fallback.",
  );
}
