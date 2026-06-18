import { guardCors } from "../server/cors.js";

const DEFAULT_CONTACT_TO_EMAIL = "notcookedaienterprise@gmail.com";
const DEFAULT_FROM_EMAIL = "NotCooked <onboarding@resend.dev>";

function json(res: any, status: number, body: Record<string, unknown>) {
  return res.status(status).json(body);
}

function readString(value: unknown, maxLength: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function parseBody(req: any) {
  if (typeof req.body !== "string") return req.body ?? {};

  try {
    return JSON.parse(req.body || "{}");
  } catch {
    return {};
  }
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export default async function contact(req: any, res: any) {
  if (!guardCors(req, res)) return;

  if (req.method !== "POST") {
    return json(res, 405, { error: "Método no permitido." });
  }

  const body = parseBody(req);
  const name = readString(body.name, 120);
  const email = readString(body.email, 180);
  const subject = readString(body.subject, 160) || "Contacto desde NotCooked";
  const message = readString(body.message, 4000);

  if (!name || !email || !message) {
    return json(res, 400, { error: "Completa nombre, email y mensaje." });
  }

  if (!isValidEmail(email)) {
    return json(res, 400, { error: "Email no válido." });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL || DEFAULT_CONTACT_TO_EMAIL;
  const from = process.env.RESEND_FROM_EMAIL || DEFAULT_FROM_EMAIL;

  if (!apiKey) {
    return json(res, 500, {
      error: "Falta configurar RESEND_API_KEY en Vercel para enviar correos desde la app.",
      code: "missing_resend_key",
    });
  }

  const text = [
    "Nuevo contacto desde NotCooked",
    "",
    `Nombre: ${name}`,
    `Email: ${email}`,
    `Asunto: ${subject}`,
    "",
    message,
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#1f1a17">
      <h1 style="margin:0 0 16px;font-size:22px">Nuevo contacto desde NotCooked</h1>
      <p><strong>Nombre:</strong> ${escapeHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Asunto:</strong> ${escapeHtml(subject)}</p>
      <div style="margin-top:18px;padding:16px;border:1px solid #eadfd6;border-radius:12px;background:#fff7ef">
        ${escapeHtml(message).replace(/\n/g, "<br />")}
      </div>
    </div>
  `;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        reply_to: email,
        subject: `[NotCooked] ${subject}`,
        text,
        html,
      }),
    });

    const responseBody = await response.json().catch(() => ({}));

    if (!response.ok) {
      return json(res, response.status, {
        error:
          typeof responseBody.message === "string"
            ? responseBody.message
            : "No se pudo enviar el mensaje.",
      });
    }

    return json(res, 200, { ok: true });
  } catch {
    return json(res, 500, { error: "No se pudo conectar con el servicio de email." });
  }
}
