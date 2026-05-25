import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChefHat, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError } from "@/core/errors";

const schema = z.object({
  password: z.string().min(6, "Mínimo 6 caracteres"),
  confirm: z.string().min(6, "Mínimo 6 caracteres"),
}).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Las contraseñas no coinciden" });

type Form = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const navigate = useNavigate();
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
      toast.success("Contraseña actualizada. Ya puedes entrar.");
      navigate("/login", { replace: true });
    } catch (e) {
      toast.error(friendlyAuthError((e as Error)?.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center gradient-hero px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
            <ChefHat className="h-7 w-7" />
          </span>
          <h1 className="text-3xl">Nueva contraseña</h1>
          <p className="text-muted-foreground">Elige una contraseña segura.</p>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="glass space-y-5 rounded-3xl p-8 animate-fade-in">
          {!ready && (
            <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
              Abre este enlace desde el email de recuperación para poder cambiar tu contraseña.
            </p>
          )}
          <div className="space-y-2">
            <Label htmlFor="password">Nueva contraseña</Label>
            <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
            {form.formState.errors.password && <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirmar contraseña</Label>
            <Input id="confirm" type="password" autoComplete="new-password" {...form.register("confirm")} />
            {form.formState.errors.confirm && <p className="text-sm text-destructive">{form.formState.errors.confirm.message}</p>}
          </div>
          <Button type="submit" disabled={loading || !ready} className="w-full gradient-primary text-primary-foreground shadow-elegant">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Cambiar contraseña
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            <Link to="/login" className="font-medium text-primary hover:underline">Volver a entrar</Link>
          </p>
        </form>
      </div>
    </div>
  );
}