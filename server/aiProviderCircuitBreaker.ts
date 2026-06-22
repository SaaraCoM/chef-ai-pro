type ProviderState = {
  failures: number;
  openedUntil: number;
  lastError: string;
};

const providerStates = new Map<string, ProviderState>();

export class AiProviderCircuitBreaker {
  private readonly failureThreshold = this.readInteger("AI_PROVIDER_CIRCUIT_FAILURES", 2, 1, 10);
  private readonly cooldownMs = this.readInteger("AI_PROVIDER_CIRCUIT_COOLDOWN_MS", 120000, 15000, 900000);

  canCall(provider: string): boolean {
    const state = providerStates.get(provider);
    if (!state) return true;
    if (state.openedUntil <= Date.now()) return true;
    return false;
  }

  recordSuccess(provider: string): void {
    providerStates.delete(provider);
  }

  recordFailure(provider: string, error: unknown): void {
    const state = providerStates.get(provider) ?? { failures: 0, openedUntil: 0, lastError: "" };
    state.failures += 1;
    state.lastError = error instanceof Error ? error.message : String(error);
    if (state.failures >= this.failureThreshold) {
      state.openedUntil = Date.now() + this.cooldownMs;
    }
    providerStates.set(provider, state);
  }

  snapshot(provider: string): Record<string, unknown> {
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

  private readInteger(name: string, fallback: number, min: number, max: number): number {
    const parsed = Number(process.env[name]);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.round(parsed)));
  }
}
