// Fallbacks hardcoded (publishable/anon — seguros en cliente) para que la
// app funcione aunque el build no haya recibido las variables VITE_*.
const FALLBACK_SUPABASE_URL = "https://fotnuzhwlhjujyqzbvhv.supabase.co";
const FALLBACK_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZvdG51emh3bGhqdWp5cXpidmh2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk2Mzc5OTgsImV4cCI6MjA5NTIxMzk5OH0.hTKjvDfZeRvb8maA9CeJvOnWwZdxH1tVXjXl1z_NXb0";

export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || FALLBACK_SUPABASE_URL,
  supabaseAnonKey:
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || FALLBACK_SUPABASE_ANON_KEY,
};

export const isConfigured = !!(env.supabaseUrl && env.supabaseAnonKey);

// Helpful early warning in development if env vars are missing — this is the
// root cause of the runtime error "supabaseUrl is required" thrown by the
// auto-generated Supabase client.
if (import.meta.env.DEV && !isConfigured) {
  // eslint-disable-next-line no-console
  console.error(
    "[env] Faltan variables VITE_SUPABASE_URL y/o VITE_SUPABASE_PUBLISHABLE_KEY. Reconecta Lovable Cloud o revisa el archivo .env.",
  );
}