import { createClient } from "@supabase/supabase-js";
import { getSupabaseServiceRoleKey, getSupabaseUrl } from "./supabaseEnv.js";

const warnedRateLimitRpcErrors = new Set<string>();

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
    if (isMissingRateLimitRpcError(error)) {
      warnOnce("missing_rpc", {
        scope,
        message: "Rate limit RPC missing from Supabase schema cache. Apply migrations and reload PostgREST schema.",
      });
      return;
    }

    warnOnce(`rpc_error:${scope}:${error.message}`, { scope, message: error.message });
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

function isMissingRateLimitRpcError(error: { message?: string; code?: string }): boolean {
  const message = String(error.message ?? "").toLowerCase();
  const code = String(error.code ?? "").toUpperCase();
  return code === "PGRST202"
    || (message.includes("could not find the function") && message.includes("check_user_rate_limit"))
    || (message.includes("schema cache") && message.includes("check_user_rate_limit"));
}

function warnOnce(key: string, payload: Record<string, unknown>): void {
  if (warnedRateLimitRpcErrors.has(key)) return;
  warnedRateLimitRpcErrors.add(key);
  console.warn("Rate limit check skipped", payload);
}
