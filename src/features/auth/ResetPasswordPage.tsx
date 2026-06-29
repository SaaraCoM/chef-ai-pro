import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError } from "@/core/errors";
import { Seo } from "@/components/Seo";
import { useTranslation } from "@/i18n/LanguageProvider";

const schema = z.object({
  password: z.string().min(6, "Use at least 6 characters"),
  confirm: z.string().min(6, "Use at least 6 characters"),
}).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

type Form = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();
  const { text } = useTranslation();
  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { password: "", confirm: "" } });

  // Supabase emits PASSWORD_RECOVERY when the user arrives from a recovery link
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const onSubmit = async ({ password }: Form) => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success(text("Password updated. You can now sign in.", "Contraseña actualizada. Ya puedes entrar."));
      navigate("/login", { replace: true });
    } catch (e) {
      toast.error(friendlyAuthError((e as Error)?.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="workbench flex min-h-screen items-center justify-center px-4 py-12">
      <Seo title="Choose a new password - NotCooked" description="Set a new password for your private NotCooked account." path="/reset-password" noIndex />
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <AppLogo className="h-14 w-14" />
          <h1 className="text-3xl">{text("New password", "Nueva contraseña")}</h1>
          <p className="text-muted-foreground">{text("Choose a secure password.", "Elige una contraseña segura.")}</p>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="glass space-y-5 rounded-2xl p-8 animate-fade-in">
          {!ready && (
            <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
              {text("Open this page from the recovery email to change your password.", "Abre este enlace desde el email de recuperación para poder cambiar tu contraseña.")}
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="password">{text("New password", "Nueva contraseña")}</Label>
            <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
            {form.formState.errors.password && <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">{text("Confirm password", "Confirmar contraseña")}</Label>
            <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
            {form.formState.errors.confirm && <p className="text-sm text-destructive">{form.formState.errors.confirm.message}</p>}
          </div>
          <Button type="submit" disabled={loading || !ready} className="w-full bg-primary text-primary-foreground shadow-elegant hover:bg-primary/90">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {text("Change password", "Cambiar contraseña")}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            <Link to="/login" className="font-medium text-primary hover:underline">{text("Back to sign in", "Volver a entrar")}</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
