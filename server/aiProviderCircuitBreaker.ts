type ProviderState = {
  failures: number;
  openedUntil: number;
  lastError: string;
};

const providerStates = new Map<string, ProviderState>();

export class AiProviderCircuitBreaker {
  private readonly enabled = this.readBoolean("AI_PROVIDER_CIRCUIT_ENABLED", false);
  private readonly failureThreshold = this.readInteger("AI_PROVIDER_CIRCUIT_FAILURES", 4, 2, 10);
  private readonly cooldownMs = this.readInteger("AI_PROVIDER_CIRCUIT_COOLDOWN_MS", 30000, 10000, 300000);

  canCall(provider: string): boolean {
    if (!this.enabled) return true;
    const state = providerStates.get(provider);
    if (!state) return true;
    if (state.openedUntil <= Date.now()) return true;
    return false;
  }

  recordSuccess(provider: string): void {
    if (!this.enabled) return;
    providerStates.delete(provider);
  }

  recordFailure(provider: string, error: unknown): void {
    if (!this.enabled || this.shouldIgnore(error)) return;
    const state = providerStates.get(provider) ?? { failures: 0, openedUntil: 0, lastError: "" };
    state.failures += 1;
    state.lastError = error instanceof Error ? error.message : String(error);
    if (state.failures >= this.failureThreshold) {
      state.openedUntil = Date.now() + this.cooldownMs;
    }
    providerStates.set(provider, state);
  }

  snapshot(provider: string): Record<string, unknown> {
    if (!this.enabled) return { provider, open: false, failures: 0, enabled: false };
    const state = providerStates.get(provider);
    if (!state) return { provider, open: false, failures: 0 };
    return {
      provider,
      open: state.openedUntil > Date.now(),
      failures: state.failures,
      openedUntil: state.openedUntil,
      lastError: state.lastError,
    };
  }

  private shouldIgnore(error: unknown): boolean {
    const message = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    return message.includes("json invalido")
      || message.includes("receta incompleta")
      || message.includes("no output generated")
      || message.includes("provider status 400")
      || message.includes("modelo no encontrado")
      || message.includes("model not found");
  }

  private readInteger(name: string, fallback: number, min: number, max: number): number {
    const parsed = Number(process.env[name]);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.round(parsed)));
  }

  private readBoolean(name: string, fallback: boolean): boolean {
    const value = process.env[name];
    if (typeof value !== "string") return fallback;
    return value === "1" || value.toLowerCase() === "true" || value.toLowerCase() === "yes";
  }
}
