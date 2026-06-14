import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2, Sparkles, Utensils } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { authRepository } from "@/repositories/authRepository";
import { friendlyAuthError } from "@/core/errors";
import { APP_NAME } from "@/core/constants";
import { Seo } from "@/components/Seo";

const schema = z.object({
  displayName: z.string().min(2, "Mínimo 2 caracteres"),
  email: z.string().email("Email no válido"),
  password: z.string().min(6, "Mínimo 6 caracteres"),
});

type Form = z.infer<typeof schema>;

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || "/app";
  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { displayName: "", email: "", password: "" } });

  const onSubmit = async (data: Form) => {
    setLoading(true);
    try {
      await authRepository.register(data.email, data.password, data.displayName);
      toast.success("Cuenta creada. Bienvenido a " + APP_NAME);
      navigate(from, { replace: true });
    } catch (e) {
      toast.error(friendlyAuthError((e as { code?: string; message?: string })?.code ?? (e as Error)?.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen gradient-hero px-4 py-8 lg:grid-cols-[minmax(0,1fr)_500px] lg:p-8">
      <Seo title="Crear cuenta - NotCooked" description="Crea tu cuenta en NotCooked y empieza a generar recetas con IA adaptadas a ti." path="/register" />

      <section className="hidden min-h-[calc(100vh-4rem)] flex-col justify-between rounded-[2rem] border border-border bg-card/70 p-8 shadow-soft backdrop-blur lg:flex">
        <Link to="/" className="flex items-center gap-3 font-extrabold">
          <AppLogo className="h-11 w-11" />
          {APP_NAME}
        </Link>

        <div className="max-w-xl">
          <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-3xl gradient-primary text-primary-foreground shadow-elegant">
            <Sparkles className="h-7 w-7" />
          </div>
          <h1 className="mb-4 text-5xl leading-tight">Empieza a cocinar con más claridad</h1>
          <p className="max-w-lg text-lg leading-8 text-muted-foreground">
            Crea recetas, guarda resultados, genera listas de compra y entra al modo cocinar con pasos guiados.
          </p>
        </div>

        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <div className="rounded-3xl border border-primary/20 bg-primary/5 p-4">
            <Utensils className="mb-3 h-5 w-5 text-primary" />
            <p className="font-bold">Recetas a medida</p>
            <p className="mt-1 text-sm text-muted-foreground">Plato concreto, ingredientes, raciones y restricciones.</p>
          </div>
          <div className="rounded-3xl border border-accent/20 bg-accent/10 p-4">
            <CheckCircle2 className="mb-3 h-5 w-5 text-accent" />
            <p className="font-bold">Flujo completo</p>
            <p className="mt-1 text-sm text-muted-foreground">Genera, ajusta, cocina y guarda en una misma cuenta.</p>
          </div>
        </div>
      </section>

      <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center lg:min-h-0">
        <div className="w-full max-w-md">
          <div className="mb-7 flex flex-col items-center gap-3 text-center lg:hidden">
            <AppLogo className="h-14 w-14" />
            <h1 className="text-3xl">Crear cuenta</h1>
            <p className="text-muted-foreground">Empieza a cocinar con IA</p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="surface-panel space-y-5 rounded-[2rem] p-6 sm:p-8">
            <div className="hidden text-center lg:block">
              <AppLogo className="mx-auto mb-4 h-14 w-14" />
              <h2 className="text-3xl">Crear cuenta</h2>
              <p className="mt-2 text-muted-foreground">Empieza a cocinar con IA</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="displayName">Nombre</Label>
              <Input id="displayName" {...form.register("displayName")} />
              {form.formState.errors.displayName && <p className="text-sm text-destructive">{form.formState.errors.displayName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
              {form.formState.errors.email && <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
              {form.formState.errors.password && <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>}
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full rounded-2xl gradient-primary font-bold text-primary-foreground shadow-elegant">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Crear cuenta
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              ¿Ya tienes cuenta? <Link to="/login" state={{ from: { pathname: from } }} className="font-semibold text-primary hover:underline">Entrar</Link>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
