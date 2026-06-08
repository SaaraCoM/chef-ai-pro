export type StripePlan = "monthly" | "yearly";

interface CheckoutRequest {
  plan: StripePlan;
  userId: string;
  email: string | null;
}

class StripeCheckoutService {
  async createCheckoutUrl(request: CheckoutRequest): Promise<string> {
    const response = await fetch("/api/create-checkout-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || "No se pudo iniciar el pago.");
    }
    if (typeof data.url !== "string" || !data.url) {
      throw new Error("Stripe no devolvio una URL de pago.");
    }

    return data.url;
  }
}

export const stripeCheckoutService = new StripeCheckoutService();
