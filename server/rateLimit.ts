import { createClient } from "@supabase/supabase-js";
import { getSupabaseServiceRoleKey, getSupabaseUrl } from "./supabaseEnv.js";

export class RateLimitError extends Error {
  constructor(
    public readonly retryAfterSeconds: number,
    public readonly scope: string,
  ) {
    super(`Demasiadas peticiones. Espera ${retryAfterSeconds} segundos e intentalo de nuevo.`);
    this.name = "RateLimitError";
  }
}

function readLimit(): number {
  const value = Number(process.env.USER_RATE_LIMIT_PER_MINUTE ?? process.env.RATE_LIMIT_PER_MINUTE ?? 20);
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 20;
}

function readWindowSeconds(): number {
  const value = Number(process.env.USER_RATE_LIMIT_WINDOW_SECONDS ?? 60);
  return Number.isFinite(value) && value > 0 ? Math.round(value) : 60;
}

export async function assertUserRateLimit(userId: string, scope: string): Promise<void> {
  if (!userId || !getSupabaseUrl() || !getSupabaseServiceRoleKey()) return;

  const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
  const { data, error } = await admin.rpc("check_user_rate_limit", {
    _user_id: userId,
    _scope: scope,
    _max_requests: readLimit(),
    _window_seconds: readWindowSeconds(),
  });

  if (error) {
    console.error("Rate limit check failed", { scope, message: error.message });
    return;
  }

  const result = data as { allowed?: boolean; retryAfterSeconds?: number } | null;
  if (result?.allowed === false) {
    throw new RateLimitError(Math.max(1, Number(result.retryAfterSeconds ?? readWindowSeconds())), scope);
  }
}

export function statusForRateLimit(error: unknown): number | null {
  return error instanceof RateLimitError ? 429 : null;
}

export function retryAfterForRateLimit(error: unknown): number | null {
  return error instanceof RateLimitError ? error.retryAfterSeconds : null;
}

export function sourceForRateLimit(error: unknown): string | null {
  return error instanceof RateLimitError ? "app_rate_limit" : null;
}
