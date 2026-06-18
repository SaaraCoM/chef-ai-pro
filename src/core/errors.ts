export class AppError extends Error {
  constructor(message: string, public code?: string, public cause?: unknown) {
    super(message);
    this.name = "AppError";
  }
}

export function toAppError(err: unknown, fallback = "Algo ha salido mal"): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof Error) return new AppError(err.message, undefined, err);
  return new AppError(fallback, undefined, err);
}

export function friendlyAuthError(code?: string): string {
  const c = (code ?? "").toLowerCase();
  if (c.includes("invalid login") || c.includes("invalid_credentials")) return "Email o contraseña incorrectos.";
  if (c.includes("user already registered") || c.includes("already registered")) return "Este email ya está registrado.";
  if (c.includes("password") && c.includes("short")) return "La contraseña debe tener al menos 6 caracteres.";
  if (c.includes("weak_password") || c.includes("pwned")) return "Contraseña demasiado débil o comprometida. Usa otra.";
  if (c.includes("invalid email")) return "Email no válido.";
  if (c.includes("rate limit") || c.includes("too many")) {
    return "Supabase ha limitado temporalmente los registros o emails de confirmación. Espera unos minutos o configura SMTP propio en Supabase Auth.";
  }
  if (c.includes("email not confirmed")) return "Confirma tu email antes de entrar.";
  return code ? `Error de autenticación: ${code}` : "Error de autenticación. Inténtalo de nuevo.";
}
