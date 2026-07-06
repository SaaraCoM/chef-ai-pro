import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChefHat, Loader2, Sparkles, Timer } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { authRepository } from "@/repositories/authRepository";
import { friendlyAuthError } from "@/core/errors";
import { APP_NAME } from "@/core/constants";
import { Seo } from "@/components/Seo";
import { analyticsService } from "@/services/analyticsService";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Use at least 6 characters"),
  rememberSession: z.boolean(),
});

type Form = z.infer<typeof schema>;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const fromLocation = (location.state as { from?: { pathname: string; search?: string } } | null)?.from;
  const from = fromLocation ? `${fromLocation.pathname}${fromLocation.search ?? ""}` : "/app";

  const form = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "", rememberSession: false } });

  const onSubmit = async (data: Form) => {
    setLoading(true);
    try {
      const user = await authRepository.login(data.email, data.password, data.rememberSession);
      analyticsService.identify(user.uid, { user_state: "authenticated" });
      analyticsService.capture("login_completed", { user_state: "authenticated" });
      toast.success("Welcome back");
      navigate(from, { replace: true });
    } catch (e) {
      toast.error(friendlyAuthError((e as { code?: string; message?: string })?.code ?? (e as Error)?.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="workbench grid min-h-screen px-4 py-8 lg:grid-cols-[minmax(0,1fr)_480px] lg:p-8">
      <Seo title="Sign in to NotCooked" description="Access your private NotCooked kitchen to generate, save and plan recipes." path="/login" noIndex />

      <section className="hidden min-h-[calc(100vh-4rem)] flex-col justify-between border-y border-border/80 bg-card/82 p-8 shadow-soft backdrop-blur lg:flex lg:border">
        <Link to="/" className="flex items-center gap-3 font-extrabold">
          <AppLogo className="h-11 w-11" />
          {APP_NAME}
        </Link>

        <div className="max-w-xl">
          <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground text-background">
            <ChefHat className="h-7 w-7" />
          </div>
          <h1 className="mb-4 text-5xl leading-tight">Return to your guided kitchen</h1>
          <p className="max-w-lg text-lg leading-8 text-muted-foreground">
            Generate practical recipes, save your favorites and resume cooking with timers and clear guidance.
          </p>
        </div>

        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <div className="border-y border-primary/20 bg-primary/5 py-4 sm:border sm:p-4">
            <Sparkles className="mb-3 h-5 w-5 text-primary" />
            <p className="font-bold">AI recipes</p>
            <p className="mt-1 text-sm text-muted-foreground">Ask for a dish or start from ingredients.</p>
          </div>
          <div className="border-y border-accent/20 bg-accent/10 py-4 sm:border sm:p-4">
            <Timer className="mb-3 h-5 w-5 text-accent" />
            <p className="font-bold">Cooking mode</p>
            <p className="mt-1 text-sm text-muted-foreground">Follow steps, timers and checklists without losing your place.</p>
          </div>
        </div>
      </section>

      <section className="flex min-h-[calc(100vh-4rem)] items-center justify-center lg:min-h-0">
        <div className="w-full max-w-md">
          <div className="mb-7 flex flex-col items-center gap-3 text-center lg:hidden">
            <AppLogo className="h-14 w-14" />
            <h2 className="text-3xl">Sign in to {APP_NAME}</h2>
            <p className="text-muted-foreground">Your personal AI cooking assistant is ready</p>
          </div>

          <form onSubmit={form.handleSubmit(onSubmit)} className="surface-panel space-y-5 rounded-2xl p-6 sm:p-8">
            <div className="hidden text-center lg:block">
              <AppLogo className="mx-auto mb-4 h-14 w-14" />
              <h2 className="text-3xl">Sign in to {APP_NAME}</h2>
              <p className="mt-2 text-muted-foreground">Your personal AI cooking assistant is ready</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
              {form.formState.errors.email && <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>}
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-background/70 p-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
                {...form.register("rememberSession")}
              />
              <span>
                <span className="block font-semibold">Keep me signed in on this device</span>
                <span className="mt-0.5 block text-muted-foreground">Use only on a private device. Otherwise the session ends when you close the browser.</span>
              </span>
            </label>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
              {form.formState.errors.password && <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>}
            </div>
            <Button type="submit" disabled={loading} className="h-11 w-full bg-primary font-bold text-primary-foreground shadow-elegant hover:bg-primary/90">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Sign in
            </Button>
            <p className="text-center text-sm">
              <Link to="/forgot-password" className="font-semibold text-primary hover:underline">Forgot your password?</Link>
            </p>
            <p className="text-center text-sm text-muted-foreground">
              New to NotCooked? <Link to="/register" state={{ from: { pathname: from } }} className="font-semibold text-primary hover:underline">Create an account</Link>
            </p>
          </form>
        </div>
      </section>
    </main>
  );
}
