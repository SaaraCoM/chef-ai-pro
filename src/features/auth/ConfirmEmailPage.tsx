import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Seo } from "@/components/Seo";

export default function ConfirmEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email
    ?? sessionStorage.getItem("notcooked-pending-email")
    ?? "";

  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled || !data.session?.access_token) return;
      sessionStorage.removeItem("notcooked-pending-email");
      navigate("/generate?tutorial=recipe", { replace: true });
    };

    checkSession();
    const interval = window.setInterval(checkSession, 1600);
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.access_token) return;
      sessionStorage.removeItem("notcooked-pending-email");
      navigate("/generate?tutorial=recipe", { replace: true });
    });

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      subscription.subscription.unsubscribe();
    };
  }, [navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-6 text-center text-foreground">
      <Seo title="Esperando confirmación email - NotCooked" description="Esperando confirmación de email." path="/confirm-email" noIndex />
      <div>
        <h1 className="text-2xl font-extrabold">esperando confirmacion email</h1>
        {email ? <p className="mt-3 text-sm text-muted-foreground">{email}</p> : null}
      </div>
    </main>
  );
}
