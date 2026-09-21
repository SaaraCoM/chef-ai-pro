import { createClient } from "npm:@supabase/supabase-js@2";

import { corsHeadersFor } from "../_shared/cors.ts";
import { COOK_ASSISTANT_SYSTEM_PROMPT } from "../_shared/cookAssistantPolicy.ts";
import { rateLimitResponse } from "../_shared/rateLimit.ts";
import { sanitizeText, sanitizeTextArray } from "../_shared/inputSanitizer.ts";
import { RequestBodyError, readJsonObjectBody } from "../_shared/requestBody.ts";

type SupabaseClient = ReturnType<typeof createClient>;

class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details = "",
  ) {
    super(message);
  }
}

class JsonResponse {
  static ok(body: Record<string, unknown>, headers: Record<string, string>): Response {
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  static error(message: string, status: number, details: string, headers: Record<string, string>): Response {
    return new Response(JSON.stringify({ error: message, details, status }), {
      status,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
}

class EnvReader {
  getSupabaseUrl(): string {
    const value = Deno.env.get("SUPABASE_URL") ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing SUPABASE_URL");
    return value;
  }

  getSupabaseAuthKey(): string {
    const value = Deno.env.get("SUPABASE_ANON_KEY")
      ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
      ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing SUPABASE_ANON_KEY");
    return value;
  }

  getServiceRoleKey(): string {
    const value = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing SUPABASE_SERVICE_ROLE_KEY");
    return value;
  }

  getGeminiApiKey(): string {
    const value = Deno.env.get("GEMINI_API_KEY")
      ?? Deno.env.get("GOOGLE_API_KEY")
      ?? Deno.env.get("GOOGLE_GENERATIVE_AI_API_KEY")
      ?? "";
    if (!value) throw new HttpError("Error interno del servidor", 500, "Missing GEMINI_API_KEY");
    return value;
  }
}

class AuthService {
  constructor(private readonly env: EnvReader) {}

  async requireUser(req: Request): Promise<{ userId: string; adminClient: SupabaseClient }> {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) throw new HttpError("Unauthorized", 401, "Missing Authorization header");

    const userClient = createClient(
      this.env.getSupabaseUrl(),
      this.env.getSupabaseAuthKey(),
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data, error } = await userClient.auth.getUser();
    if (error || !data?.user) throw new HttpError("Unauthorized", 401, "Invalid Supabase session");

    const adminClient = createClient(this.env.getSupabaseUrl(), this.env.getServiceRoleKey());
    return { userId: data.user.id, adminClient };
  }
}

interface AgentRequest {
  recipeTitle: string;
  stepText: string;
  question: string;
  contextTools: string[];
  contextIngredients: string[];
}

class RequestReader {
  async read(req: Request): Promise<AgentRequest> {
    if (req.method === "OPTIONS") throw new HttpError("ok", 204);
    if (req.method !== "POST") throw new HttpError("Metodo no permitido", 405, `Method ${req.method}`);

    try {
      const body = await readJsonObjectBody(req);
      
      return {
        recipeTitle: sanitizeText(body.recipeTitle, 160),
        stepText: sanitizeText(body.stepText, 800),
        question: sanitizeText(body.question, 600),
        contextTools: sanitizeTextArray(body.contextTools, 20, 80),
        contextIngredients: sanitizeTextArray(body.contextIngredients, 40, 80),
      };
    } catch (error) {
      if (error instanceof RequestBodyError) throw new HttpError(error.message, error.status, error.details);
      if (error instanceof HttpError) throw error;
      throw new HttpError("Body invalido", 400, "Request body must be valid JSON");
    }
  }
}

class PromptBuilder {
  build(request: AgentRequest): string {
    return `
Eres un asistente experto de cocina. Estás ayudando a un usuario que está cocinando una receta.
Receta actual: ${request.recipeTitle}
Paso actual en el que se encuentra el usuario: "${request.stepText}"
Ingredientes del paso: ${request.contextIngredients.join(", ") || "Ninguno específico"}
Utensilios del paso: ${request.contextTools.join(", ") || "Ninguno específico"}

El usuario te pregunta: "${request.question}"

Responde de forma concisa, directa y amigable en español. No añadas introducciones largas ni conclusiones innecesarias. Céntrate en resolver la duda del usuario basándote en el contexto del paso actual. Si la pregunta no está relacionada con la receta o la cocina, indícale amablemente que estás aquí para ayudarle con la cocina.
`;
  }
}

class GeminiProvider {
  private readonly maxAttempts = 2;

  constructor(
    private readonly env: EnvReader,
    private readonly promptBuilder: PromptBuilder
  ) {}

  async ask(request: AgentRequest): Promise<string> {
    const apiKey = this.env.getGeminiApiKey();
    const model = Deno.env.get("GEMINI_AGENT_MODEL") ?? "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const prompt = this.promptBuilder.build(request);

    const payload = {
      systemInstruction: { parts: [{ text: COOK_ASSISTANT_SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
      }
    };

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        const response = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000),
        });

        if (!response.ok) {
          const text = await response.text();
          throw new Error(`Gemini API error ${response.status}: ${text}`);
        }

        const data = await response.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === "string") return text.trim();
        throw new Error("Invalid response format from Gemini");
      } catch (err) {
        lastError = err as Error;
        await new Promise(r => setTimeout(r, 1000));
      }
    }

    console.error("Gemini request failed after retries", lastError);
    throw new HttpError("Error al consultar a la IA", 502, lastError?.message);
  }
}

Deno.serve(async (req) => {
  const headers = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });

  try {
    const reader = new RequestReader();
    const env = new EnvReader();
    const auth = new AuthService(env);
    const promptBuilder = new PromptBuilder();
    const provider = new GeminiProvider(env, promptBuilder);

    const { userId, adminClient } = await auth.requireUser(req);
    const limited = await rateLimitResponse(adminClient, userId, "edge:notcooked-agent", headers);
    if (limited) return limited;

    const request = await reader.read(req);
    const answer = await provider.ask(request);

    return JsonResponse.ok({ answer }, headers);
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.status === 204) {
        return new Response(null, { status: 204, headers });
      }
      return JsonResponse.error(error.message, error.status, error.details, headers);
    }
    console.error("Unexpected error", error);
    return JsonResponse.error("Error interno del servidor", 500, "", headers);
  }
});
