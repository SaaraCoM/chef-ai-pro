export type PayPalPlan = "monthly" | "yearly";

interface PayPalCheckoutRequest {
  plan: PayPalPlan;
  userId: string;
  email: string | null;
}

class PayPalCheckoutService {
  async createCheckoutUrl(request: PayPalCheckoutRequest): Promise<string> {
    const response = await fetch("/api/create-paypal-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || "No se pudo iniciar el pago con PayPal.");
    }
    if (typeof data.url !== "string" || !data.url) {
      throw new Error("PayPal no devolvio una URL de pago.");
    }

    return data.url;
  }

  async captureOrder(subscriptionId: string, userId: string, plan: PayPalPlan, email: string | null): Promise<boolean> {
    const response = await fetch("/api/capture-paypal-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: subscriptionId, userId, plan, email }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || "No se pudo verificar el pago con PayPal.");
    }

    return data?.captured === true;
  }
}

export const paypalCheckoutService = new PayPalCheckoutService();
