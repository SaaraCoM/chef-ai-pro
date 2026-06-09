export function getSupabaseEnv() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY
    || process.env.SUPABASE_PUBLISHABLE_KEY
    || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || process.env.VITE_SUPABASE_ANON_KEY
    || "";
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!supabaseUrl) {
    throw new Error("Missing SUPABASE_URL");
  }

  if (!supabaseAnonKey) {
    throw new Error("Missing SUPABASE_ANON_KEY");
  }

  return {
    supabaseUrl,
    supabaseAnonKey,
    supabaseServiceRoleKey,
  };
}

export function getSupabaseUrl() {
  return getSupabaseEnv().supabaseUrl;
}

export function getSupabaseServiceRoleKey() {
  return getSupabaseEnv().supabaseServiceRoleKey;
}

export function getSupabasePublicKey() {
  return getSupabaseEnv().supabaseAnonKey;
}

export function hasSupabaseAdminEnv() {
  const env = getSupabaseEnv();
  return !!(env.supabaseUrl && env.supabaseServiceRoleKey);
}
