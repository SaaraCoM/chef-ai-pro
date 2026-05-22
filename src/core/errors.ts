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
  switch (code) {
    case "auth/invalid-email": return "Email no válido.";
    case "auth/email-already-in-use": return "Este email ya está registrado.";
    case "auth/weak-password": return "La contraseña debe tener al menos 6 caracteres.";
    case "auth/wrong-password":
    case "auth/invalid-credential": return "Email o contraseña incorrectos.";
    case "auth/user-not-found": return "No existe una cuenta con ese email.";
    case "auth/too-many-requests": return "Demasiados intentos. Inténtalo más tarde.";
    default: return "Error de autenticación. Inténtalo de nuevo.";
  }
}