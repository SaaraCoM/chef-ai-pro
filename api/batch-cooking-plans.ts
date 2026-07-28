import { createClient } from "@supabase/supabase-js";
import { guardCors } from "../server/cors.js";
import { hasPremiumEntitlement } from "../server/entitlements.js";
import { assertUserRateLimit, statusForRateLimit } from "../server/rateLimit.js";
import { getSupabasePublicKey, getSupabaseServiceRoleKey, getSupabaseUrl } from "../server/supabaseEnv.js";
import { sanitizeText, sanitizeUuid } from "../server/inputSanitizer.js";
import { batchCookingConfigSchema, batchCookingPlanSchema } from "../src/models/batchCooking.js";

class BatchPlanApiError extends Error {
  constructor(public readonly code: string, message: string, public readonly status: number) {
    super(message);
  }
}

function readBody(req: any): Record<string, unknown> {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      const parsed = JSON.parse(req.body);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
}

async function authorize(req: any): Promise<string> {
  const authorization = req.headers.authorization || req.headers.Authorization || "";
  if (!authorization) throw new BatchPlanApiError("unauthorized", "Unauthorized", 401);
  const client = createClient(getSupabaseUrl(), getSupabasePublicKey(), { global: { headers: { Authorization: authorization } } });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new BatchPlanApiError("unauthorized", "Unauthorized", 401);

  const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
  const { data: profile } = await admin
    .from("profiles")
    .select("plan, is_creator, subscription_status, premium_expires_at")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!hasPremiumEntitlement(profile)) {
    throw new BatchPlanApiError("premium_required", "La cocina semanal es una función Premium.", 403);
  }
  return data.user.id;
}

function mapRow(row: Record<string, unknown>) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    status: row.status,
    version: row.version,
    config: row.config,
    plan: row.plan,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export default async function batchCookingPlans(req: any, res: any) {
  if (!guardCors(req, res)) return;
  try {
    if (!getSupabaseUrl() || !getSupabasePublicKey() || !getSupabaseServiceRoleKey()) {
      throw new BatchPlanApiError("server_unconfigured", "Faltan variables de Supabase.", 500);
    }
    const userId = await authorize(req);
    await assertUserRateLimit(userId, `api:batch-cooking-plans:${String(req.method).toLowerCase()}`);
    const admin = createClient(getSupabaseUrl(), getSupabaseServiceRoleKey());
    const id = sanitizeUuid(req.query?.id);

    if (req.method === "GET") {
      if (id) {
        const { data, error } = await admin.from("batch_cooking_plans").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
        if (error) throw error;
        if (!data) throw new BatchPlanApiError("not_found", "Plan no encontrado.", 404);
        res.status(200).json({ plan: mapRow(data) });
        return;
      }
      const { data, error } = await admin
        .from("batch_cooking_plans")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      res.status(200).json({ plans: (data ?? []).map(mapRow) });
      return;
    }

    if (req.method === "POST") {
      const body = readBody(req);
      const config = batchCookingConfigSchema.parse(body.config);
      const plan = batchCookingPlanSchema.parse(body.plan);
      const title = sanitizeText(body.title, 200) || plan.title;
      const { data, error } = await admin
        .from("batch_cooking_plans")
        .insert({
          user_id: userId,
          title,
          status: "ready",
          version: plan.version,
          supermarket: config.supermarket,
          selected_recipe_ids: config.selectedRecipeIds,
          config,
          plan,
        })
        .select("*")
        .single();
      if (error) throw error;
      res.status(201).json({ plan: mapRow(data) });
      return;
    }

    if (req.method === "PATCH") {
      if (!id) throw new BatchPlanApiError("id_required", "Falta el identificador del plan.", 400);
      const body = readBody(req);
      const patch: Record<string, unknown> = {};
      if (body.title !== undefined) patch.title = sanitizeText(body.title, 200);
      if (body.status === "draft" || body.status === "ready" || body.status === "archived") patch.status = body.status;
      if (body.config !== undefined) {
        const config = batchCookingConfigSchema.parse(body.config);
        patch.config = config;
        patch.supermarket = config.supermarket;
        patch.selected_recipe_ids = config.selectedRecipeIds;
      }
      if (body.plan !== undefined) {
        const plan = batchCookingPlanSchema.parse(body.plan);
        patch.plan = plan;
        patch.version = plan.version;
      }
      const { data, error } = await admin
        .from("batch_cooking_plans")
        .update(patch)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new BatchPlanApiError("not_found", "Plan no encontrado.", 404);
      res.status(200).json({ plan: mapRow(data) });
      return;
    }

    if (req.method === "DELETE") {
      if (!id) throw new BatchPlanApiError("id_required", "Falta el identificador del plan.", 400);
      const { data, error } = await admin
        .from("batch_cooking_plans")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new BatchPlanApiError("not_found", "Plan no encontrado.", 404);
      res.status(200).json({ deleted: true, id });
      return;
    }

    res.status(405).json({ error: { code: "method_not_allowed", message: "Método no permitido" } });
  } catch (error) {
    const rateLimitStatus = statusForRateLimit(error);
    if (rateLimitStatus) {
      res.status(rateLimitStatus).json({ error: { code: "rate_limited", message: error instanceof Error ? error.message : "Demasiadas peticiones." } });
      return;
    }
    const known = error instanceof BatchPlanApiError ? error : null;
    if (!known) console.error("Batch plan API failed", { error: error instanceof Error ? error.message : error });
    res.status(known?.status ?? 500).json({ error: { code: known?.code ?? "batch_plan_failed", message: known?.message ?? "No se pudo procesar el plan." } });
  }
}
