export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "",
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || "",
  supabaseProjectId: import.meta.env.VITE_SUPABASE_PROJECT_ID || "",
  appUrl: import.meta.env.VITE_APP_URL || "https://notcookedai.vercel.app",
  posthogKey: import.meta.env.VITE_PUBLIC_POSTHOG_KEY || "",
  posthogHost: import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
};

export const isConfigured = !!(env.supabaseUrl && env.supabaseAnonKey);

if (import.meta.env.DEV && !import.meta.env.VITE_SUPABASE_URL) {
  console.warn(
    "[env] No se ha definido VITE_SUPABASE_URL. Configura las variables de Supabase antes de arrancar la app.",
  );
}

if (
  import.meta.env.DEV
  && !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  && !import.meta.env.VITE_SUPABASE_ANON_KEY
) {
  console.warn(
    "[env] No se ha definido VITE_SUPABASE_PUBLISHABLE_KEY ni VITE_SUPABASE_ANON_KEY. Configura la clave publica de Supabase.",
  );
}
