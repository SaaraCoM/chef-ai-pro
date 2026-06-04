import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChefHat, Loader2 } from "lucide-react";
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
  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { displayName: "", email: "", password: "" } });

  const onSubmit = async (data: Form) => {
    setLoading(true);
    try {
      await authRepository.register(data.email, data.password, data.displayName);
      toast.success("¡Cuenta creada! Bienvenido a " + APP_NAME);
      navigate("/", { replace: true });
    } catch (e) {
      toast.error(friendlyAuthError((e as { code?: string; message?: string })?.code ?? (e as Error)?.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center gradient-hero px-4 py-12">
      <Seo title="Crear cuenta — ChefIA Pro" description="Crea tu cuenta en ChefIA Pro y empieza a generar recetas con IA adaptadas a ti." path="/register" />
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
            <ChefHat className="h-7 w-7" />
          </span>
          <h1 className="text-3xl">Crear cuenta</h1>
          <p className="text-muted-foreground">Empieza a cocinar con IA</p>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="glass space-y-5 rounded-3xl p-8">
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
          <Button type="submit" disabled={loading} className="w-full gradient-primary text-primary-foreground shadow-elegant">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Crear cuenta
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            ¿Ya tienes cuenta? <Link to="/login" className="font-medium text-primary hover:underline">Entrar</Link>
          </p>
        </form>
      </div>
    </main>
  );
}