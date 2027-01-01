export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || "",
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || "",
  supabaseProjectId: import.meta.env.VITE_SUPABASE_PROJECT_ID || "",
};

const DEFAULT_NATIVE_API_BASE = "https://notcooked.asociacioniacus.es";

export function isCapacitorNative(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  const platform = cap?.getPlatform?.();
  if (platform === "android" || platform === "ios") return true;
  return window.location.protocol === "capacitor:";
}

export function apiUrl(path: string): string {
  if (!isCapacitorNative()) return path;
  const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_NATIVE_API_BASE).replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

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
