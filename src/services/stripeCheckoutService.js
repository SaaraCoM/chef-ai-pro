 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; } 








class StripeCheckoutService {
  async createCheckoutUrl(request) {
    const response = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(_optionalChain([data, 'optionalAccess', _ => _.error]) || "No se pudo iniciar el pago.");
    }
    if (typeof data.url !== "string" || !data.url) {
      throw new Error("Stripe no devolvio una URL de pago.");
    }

    return data.url;
  }

  async verifyCheckoutSession(sessionId, userId) {
    const response = await fetch("/api/verify-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, userId }),
    });

    const data = await response.json().catch(() => ({}));
    if (response.status === 202) return false;
    if (!response.ok) {
      throw new Error(_optionalChain([data, 'optionalAccess', _2 => _2.error]) || "No se pudo verificar el pago.");
    }

    return _optionalChain([data, 'optionalAccess', _3 => _3.verified]) === true;
  }
}

export const stripeCheckoutService = new StripeCheckoutService();
