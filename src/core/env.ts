export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "",
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
  supabaseProjectId: import.meta.env.VITE_SUPABASE_PROJECT_ID || "",
};

export const isConfigured = !!(env.supabaseUrl && env.supabaseAnonKey);

if (import.meta.env.DEV && !import.meta.env.VITE_SUPABASE_URL) {
  console.warn(
    "[env] No se ha definido VITE_SUPABASE_URL. Configura las variables de Supabase antes de arrancar la app.",
  );
}
