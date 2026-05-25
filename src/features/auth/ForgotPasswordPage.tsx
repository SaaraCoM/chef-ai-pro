import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChefHat, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { friendlyAuthError } from "@/core/errors";

const schema = z.object({ email: z.string().email("Email no válido") });
type Form = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const onSubmit = async ({ email }: Form) => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      toast.success("Si el email existe, te hemos enviado un enlace para recuperar tu contraseña.");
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
          <h1 className="text-3xl">He olvidado mi contraseña</h1>
          <p className="text-muted-foreground">Te enviaremos un enlace para restablecerla.</p>
        </div>

        {sent ? (
          <div className="glass space-y-4 rounded-3xl p-8 text-center animate-fade-in">
            <MailCheck className="mx-auto h-12 w-12 text-primary" />
            <p>Revisa tu bandeja de entrada (y la carpeta de spam).</p>
            <Button asChild className="w-full"><Link to="/login">Volver a entrar</Link></Button>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="glass space-y-5 rounded-3xl p-8 animate-fade-in">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
              {form.formState.errors.email && <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>}
            </div>
            <Button type="submit" disabled={loading} className="w-full gradient-primary text-primary-foreground shadow-elegant">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Enviar enlace
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              ¿Lo recuerdas? <Link to="/login" className="font-medium text-primary hover:underline">Entrar</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}