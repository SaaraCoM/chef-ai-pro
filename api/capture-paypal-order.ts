import {
  PAYPAL_AMOUNT_BY_PLAN,
  activatePremium,
  getPayPalAccessToken,
  getPayPalBaseUrl,
  normalizePlan,
  readBody,
} from "./paypal";

function getCapturedAmount(order: any): string {
  const captures = order?.purchase_units?.[0]?.payments?.captures;
  if (!Array.isArray(captures) || captures.length === 0) return "";
  const amount = captures[0]?.amount;
  return typeof amount?.value === "string" && amount?.currency_code === "EUR" ? amount.value : "";
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Metodo no permitido" });
    return;
  }

  try {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      res.status(500).json({ error: "Faltan variables de entorno de Supabase." });
      return;
    }

    const body = readBody(req);
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const userId = typeof body.userId === "string" ? body.userId : "";
    const plan = normalizePlan(body.plan);

    if (!orderId || !userId || !plan) {
      res.status(400).json({ error: "Falta orderId, userId o plan." });
      return;
    }

    const accessToken = await getPayPalAccessToken();
    const response = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      res.status(500).json({ error: data?.message || "No se pudo capturar el pago de PayPal." });
      return;
    }

    const customId = data?.purchase_units?.[0]?.custom_id;
    const capturedAmount = getCapturedAmount(data);
    if (data.status !== "COMPLETED" || customId !== userId || capturedAmount !== PAYPAL_AMOUNT_BY_PLAN[plan]) {
      res.status(403).json({ error: "El pago de PayPal no coincide con este usuario o plan." });
      return;
    }

    await activatePremium({ uid: userId, plan, paypalOrderId: orderId });
    res.status(200).json({ captured: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Error de PayPal." });
  }
}
