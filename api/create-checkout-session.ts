import { guardCors } from "../server/cors.js";

// Historical subscriptions can still be managed through manage-subscription.
// New subscriptions are closed under the universal access policy.
export default async function handler(req: any, res: any) {
  if (!guardCors(req, res)) return;
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido" });
    return;
  }
  res.status(410).json({ code: "SUBSCRIPTIONS_CLOSED", error: "No se necesitan suscripciones. Todos los usuarios disponen de 10 recetas al día." });
}
