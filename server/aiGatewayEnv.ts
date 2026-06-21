export class AiGatewayEnvironment {
  getApiKey(): string {
    return process.env.AI_GATEWAY_API_KEY
      || process.env.VERCEL_AI_GATEWAY_API_KEY
      || process.env.VERCEL_AI_API
      || "";
  }

  ensureAliases(): void {
    const apiKey = this.getApiKey();
    if (!apiKey) return;

    if (!process.env.AI_GATEWAY_API_KEY) process.env.AI_GATEWAY_API_KEY = apiKey;
    if (!process.env.VERCEL_AI_GATEWAY_API_KEY) process.env.VERCEL_AI_GATEWAY_API_KEY = apiKey;
  }

  hasGatewayAccess(): boolean {
    return !!(process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN || this.getApiKey());
  }

  assertConfigured(): void {
    if (this.hasGatewayAccess()) return;
    throw new Error("Falta OIDC de Vercel o AI_GATEWAY_API_KEY/VERCEL_AI_GATEWAY_API_KEY/VERCEL_AI_API para usar AI Gateway.");
  }

  warnIfLocalGatewayEnvIsMissing(): void {
    if (process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN || this.getApiKey()) return;
    console.warn("AI Gateway local necesita VERCEL_OIDC_TOKEN. Ejecuta `vercel link` y `vercel env pull` para desarrollo local.");
  }
}
