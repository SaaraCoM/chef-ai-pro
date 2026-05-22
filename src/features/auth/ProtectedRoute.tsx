import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "./authStore";
import { LoadingView } from "@/components/LoadingView";
import { firebaseReady } from "@/core/firebase";
import { ConfigMissingNotice } from "@/components/ConfigMissingNotice";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, initialized } = useAuthStore();
  const location = useLocation();

  if (!firebaseReady) return <ConfigMissingNotice />;
  if (!initialized) return <LoadingView label="Verificando sesión..." />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;

  return <>{children}</>;
}