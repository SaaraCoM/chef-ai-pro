import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

function readLimit(): number {
  const value = Number(Deno.env.get("USER_RATE_LIMIT_PER_MINUTE") ?? Deno.env.get("RATE_LIMIT_PER_MINUTE") ?? 20);
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 20;
}

function readWindowSeconds(): number {
  const value = Number(Deno.env.get("USER_RATE_LIMIT_WINDOW_SECONDS") ?? 60);
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 60;
}

export async function rateLimitResponse(
  adminClient: SupabaseClient,
  userId: string,
  scope: string,
  headers: Record<string, string>,
): Promise<Response | null> {
  if (!userId || !adminClient) return null;

  const { data, error } = await adminClient.rpc("check_user_rate_limit", {
    _user_id: userId,
    _scope: scope,
    _max_requests: readLimit(),
    _window_seconds: readWindowSeconds(),
  });

  if (error) {
    console.error("rate limit check failed", { scope, message: error.message });
    return null;
  }

  const result = data as { allowed?: boolean; retryAfterSeconds?: number } | null;
  if (result?.allowed !== false) return null;

  const retryAfterSeconds = Math.max(1, Number(result.retryAfterSeconds ?? readWindowSeconds()));
  return new Response(
    JSON.stringify({ error: `Demasiadas peticiones. Espera ${retryAfterSeconds} segundos e intentalo de nuevo.` }),
    {
      status: 429,
      headers: {
        ...headers,
        "Content-Type": "application/json",
        "Retry-After": String(retryAfterSeconds),
      },
    },
  );
}
