import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "./authStore";
import { LoadingView } from "@/components/LoadingView";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, initialized } = useAuthStore();
  const location = useLocation();

  if (!initialized) return <LoadingView label="Verificando sesión..." />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  return <>{children}</>;
}