import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "./authStore";
import { LoadingView } from "@/components/LoadingView";
import { useTranslation } from "@/i18n/LanguageProvider";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, initialized } = useAuthStore();
  const location = useLocation();
  const { text } = useTranslation();

  if (!initialized) return <LoadingView label={text("Checking session...", "Verificando sesión...")} />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  return <>{children}</>;
}
