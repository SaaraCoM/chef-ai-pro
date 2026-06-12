export class RequestBodyError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
    public readonly details = "",
  ) {
    super(message);
  }
}

export async function readJsonObjectBody(req: Request): Promise<Record<string, unknown>> {
  if (req.bodyUsed) {
    throw new RequestBodyError("Body invalido", 400, "Request body was already consumed");
  }

  const contentType = req.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("application/x-www-form-urlencoded") || contentType.includes("multipart/form-data")) {
    return readFormBody(req);
  }

  const rawBody = await readTextBody(req);
  if (!rawBody.trim()) {
    throw new RequestBodyError("Body vacio", 400, "Request body is empty");
  }

  return parseJsonObject(rawBody);
}

async function readTextBody(req: Request): Promise<string> {
  try {
    return await req.text();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new RequestBodyError("Body invalido", 400, `Could not read request body: ${message}`);
  }
}

async function readFormBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const form = await req.formData();
    const body: Record<string, unknown> = {};
    for (const [key, value] of form.entries()) {
      body[key] = typeof value === "string" ? value : value.name;
    }
    return body;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new RequestBodyError("Body invalido", 400, `Could not read form body: ${message}`);
  }
}

function parseJsonObject(rawBody: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new RequestBodyError("Body invalido", 400, `Request body must be valid JSON: ${message}`);
  }

  if (typeof parsed === "string") {
    const trimmed = parsed.trim();
    if (!trimmed) {
      throw new RequestBodyError("Body invalido", 400, "Expected JSON object, got empty string");
    }
    return parseJsonObject(trimmed);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new RequestBodyError("Body invalido", 400, "Expected JSON object");
  }

  return parsed as Record<string, unknown>;
}
