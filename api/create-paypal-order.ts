import {
  PAYPAL_AMOUNT_BY_PLAN,
  getBaseUrl,
  getPayPalAccessToken,
  getPayPalBaseUrl,
  normalizePlan,
  readBody,
} from "./paypal";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    const body = readBody(req);
    const plan = normalizePlan(body.plan);
    const userId = typeof body.userId === "string" ? body.userId : "";
    const email = typeof body.email === "string" ? body.email : "";

    if (!plan) {
      res.status(400).json({ error: "Plan PayPal no valido." });
      return;
    }
    if (!userId) {
      res.status(400).json({ error: "Falta el usuario para crear el pago." });
      return;
    }

    const baseUrl = getBaseUrl(req);
    const accessToken = await getPayPalAccessToken();
    const response = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            custom_id: userId,
            description: `NotCooked Premium ${plan}`,
            amount: {
              currency_code: "EUR",
              value: PAYPAL_AMOUNT_BY_PLAN[plan],
            },
          },
        ],
        payment_source: {
          paypal: {
            experience_context: {
              brand_name: "NotCooked",
              shipping_preference: "NO_SHIPPING",
              user_action: "PAY_NOW",
              return_url: `${baseUrl}/pricing?paypal=success&plan=${plan}`,
              cancel_url: `${baseUrl}/pricing?paypal=cancelled`,
            },
          },
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      res.status(500).json({ error: data?.message || "No se pudo crear el pago con PayPal." });
      return;
    }

    const approveLink = Array.isArray(data.links)
      ? data.links.find((link: { rel?: string }) => link.rel === "payer-action" || link.rel === "approve")
      : null;
    if (!approveLink?.href || typeof data.id !== "string") {
      res.status(500).json({ error: "PayPal no devolvio una URL de aprobacion." });
      return;
    }

    res.status(200).json({ id: data.id, url: approveLink.href, email });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Error de PayPal." });
  }
}
