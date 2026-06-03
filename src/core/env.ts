export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? "",
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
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