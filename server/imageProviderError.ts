export class ImageProviderError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly retryable: boolean,
    message: string,
  ) { super(message); this.name = "ImageProviderError"; }
}

export function imageProviderError(error: unknown): ImageProviderError {
  if (error instanceof ImageProviderError) return error;
  const row = error as { statusCode?: number; status?: number; name?: string; message?: string; cause?: unknown } | null;
  const status = row?.statusCode ?? row?.status;
  const message = String(row?.message ?? "").toLowerCase();
  if (status === 401 || status === 403 || /authentication|oidc|api.key|not.configured/.test(message))
    return new ImageProviderError("IMAGE_PROVIDER_AUTH", 503, false, "Vercel AI Gateway no acepta la credencial del servidor. Revisa su configuración.");
  if (status === 402 || /insufficient.*(credit|balance)|payment required/.test(message))
    return new ImageProviderError("IMAGE_PROVIDER_CREDITS", 503, false, "Vercel AI Gateway no tiene saldo disponible para generar imágenes.");
  if (status === 429)
    return new ImageProviderError("IMAGE_PROVIDER_RATE_LIMITED", 429, true, "El proveedor ha limitado las solicitudes. Espera un minuto y reinténtalo.");
  if (/abort|timeout/.test(String(row?.name).toLowerCase()) || /timed out|timeout/.test(message))
    return new ImageProviderError("IMAGE_PROVIDER_TIMEOUT", 504, true, "La generación ha tardado demasiado. Reinténtalo.");
  if (row?.cause && row.cause !== error) return imageProviderError(row.cause);
  return new ImageProviderError("IMAGE_GENERATION_FAILED", 502, true, "El proveedor no pudo generar la imagen. Reinténtalo.");
}
