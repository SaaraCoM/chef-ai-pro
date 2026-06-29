import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, MailCheck, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppLogo } from "@/components/AppLogo";
import { Seo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useTranslation } from "@/i18n/LanguageProvider";

const PENDING_EMAIL_KEY = "notcooked-pending-email";
const EMAIL_CONFIRMED_EVENT_KEY = "notcooked-email-confirmed-event";
const EXCHANGED_CONFIRMATION_CODE_KEY = "notcooked-exchanged-confirmation-code";
const LAST_CONFIRMATION_RESEND_KEY = "notcooked-last-confirmation-resend";
const RESEND_COOLDOWN_MS = 60_000;

export default function ConfirmEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { language, text } = useTranslation();
  const stateEmail = (location.state as { email?: string } | null)?.email ?? "";
  const savedEmail = sessionStorage.getItem(PENDING_EMAIL_KEY) ?? "";
  const initialEmail = stateEmail || savedEmail;

  const [email, setEmail] = useState(initialEmail);
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [lastSentAt, setLastSentAt] = useState<Date | null>(null);

  const cleanEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  const goToTutorial = useCallback(() => {
    sessionStorage.removeItem(PENDING_EMAIL_KEY);
    localStorage.setItem(
      EMAIL_CONFIRMED_EVENT_KEY,
      JSON.stringify({ email: cleanEmail || initialEmail, confirmedAt: Date.now() }),
    );
    navigate("/generate?tutorial=recipe", { replace: true });
  }, [cleanEmail, initialEmail, navigate]);

  useEffect(() => {
    const exchangeConfirmationCode = async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (!code) return;
      if (sessionStorage.getItem(EXCHANGED_CONFIRMATION_CODE_KEY) === code) return;

      setChecking(true);
      try {
        sessionStorage.setItem(EXCHANGED_CONFIRMATION_CODE_KEY, code);
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) throw error;
        goToTutorial();
      } catch (error) {
        sessionStorage.removeItem(EXCHANGED_CONFIRMATION_CODE_KEY);
        toast.error((error as Error).message || text("The email could not be confirmed.", "No se pudo confirmar el email."));
      } finally {
        setChecking(false);
      }
    };

    exchangeConfirmationCode();
  }, [goToTutorial, text]);

  const checkSession = useCallback(
    async (showFeedback = false) => {
      if (showFeedback) setChecking(true);

      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (data.session?.access_token) {
          goToTutorial();
          return;
        }

        if (showFeedback) {
          toast.info(text("Confirmation has not been detected yet. Open the link in the email and check again.", "Todavía no detecto la confirmación. Abre el enlace del email y vuelve a comprobar."));
        }
      } catch (error) {
        toast.error((error as Error).message || text("The session could not be checked.", "No se pudo comprobar la sesión."));
      } finally {
        if (showFeedback) setChecking(false);
      }
    },
    [goToTutorial, text],
  );

  useEffect(() => {
    let cancelled = false;

    const silentCheck = async () => {
      if (cancelled) return;
      await checkSession(false);
    };

    silentCheck();
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.access_token) return;
      goToTutorial();
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [checkSession, goToTutorial]);

  useEffect(() => {
    const releaseConfirmedAccount = (event: StorageEvent) => {
      if (event.key !== EMAIL_CONFIRMED_EVENT_KEY || !event.newValue) return;
      goToTutorial();
    };

    window.addEventListener("storage", releaseConfirmedAccount);
    return () => window.removeEventListener("storage", releaseConfirmedAccount);
  }, [goToTutorial]);

  const resendEmail = async () => {
    if (!cleanEmail) {
      toast.error(text("Enter the email address you registered with.", "Escribe el email con el que te registraste."));
      return;
    }

    const lastResend = Number(localStorage.getItem(LAST_CONFIRMATION_RESEND_KEY) ?? "0");
    const remainingMs = RESEND_COOLDOWN_MS - (Date.now() - lastResend);
    if (remainingMs > 0) {
      toast.info(text(`Wait ${Math.ceil(remainingMs / 1000)} seconds before resending another email.`, `Espera ${Math.ceil(remainingMs / 1000)} segundos antes de reenviar otro email.`));
      return;
    }

    setSending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: cleanEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/confirm-email`,
        },
      });

      if (error) throw error;

      sessionStorage.setItem(PENDING_EMAIL_KEY, cleanEmail);
      localStorage.setItem(LAST_CONFIRMATION_RESEND_KEY, String(Date.now()));
      setLastSentAt(new Date());
      toast.success(text("Confirmation email resent.", "Email de confirmación reenviado."));
    } catch (error) {
      toast.error((error as Error).message || text("The email could not be resent.", "No se pudo reenviar el email."));
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="workbench min-h-screen px-4 py-6 text-foreground sm:px-6 lg:px-8">
      <Seo
        title={text("Waiting for email confirmation - NotCooked", "Esperando confirmación email - NotCooked")}
        description={text("Confirm your email to start the interactive NotCooked tutorial.", "Confirma tu email para empezar el tutorial interactivo de NotCooked.")}
        path="/confirm-email"
        noIndex
      />

      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-6xl flex-col">
        <header className="flex items-center justify-between gap-4 py-3">
          <Link to="/" className="flex items-center gap-3 font-extrabold">
            <AppLogo className="h-10 w-10" />
            <span className="hidden sm:inline">NotCooked</span>
          </Link>
          <Button asChild variant="ghost" className="gap-2">
            <Link to="/register">
              <ArrowLeft className="h-4 w-4" />
              {text("Register", "Registro")}
            </Link>
          </Button>
        </header>

        <section className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(420px,0.7fr)]">
          <div className="order-2 lg:order-1">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-2 text-sm font-bold text-primary">
              <ShieldCheck className="h-4 w-4" />
              {text("Account awaiting verification", "Cuenta pendiente de verificación")}
            </div>

            <h1 className="max-w-3xl text-4xl font-black leading-tight sm:text-5xl lg:text-6xl">
              {text("waiting for email confirmation", "esperando confirmación de email")}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
              {text(
                "Before starting the interactive tutorial, we need to confirm your email. Once you open the link, the app will automatically begin the chicken and rice tutorial.",
                "Antes de iniciar el tutorial interactivo necesitamos confirmar tu email. Cuando pulses el enlace del correo, la app entrará automáticamente en el tutorial con la receta de arroz con pollo.",
              )}
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {(language === "es" ? ["Revisa Gmail", "Abre el enlace", "Empieza el tutorial"] : ["Check your inbox", "Open the link", "Start the tutorial"]).map((step, index) => (
                <div key={step} className="border-y border-border/80 bg-card/70 px-4 py-4 sm:border">
                  <span className="text-xs font-black uppercase tracking-[0.18em] text-primary">{text("Step", "Paso")} {index + 1}</span>
                  <p className="mt-2 font-bold">{step}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="order-1 lg:order-2">
            <div className="surface-panel rounded-3xl p-5 shadow-elegant sm:p-7">
              <div className="mb-6 flex items-start gap-4">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-elegant">
                  <MailCheck className="h-8 w-8" />
                  <span className="absolute -right-1 -top-1 h-4 w-4 animate-ping rounded-full bg-accent" />
                  <span className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-accent" />
                </div>
                <div>
                  <p className="text-sm font-black uppercase tracking-[0.16em] text-muted-foreground">{text("Confirm your email", "Confirma tu email")}</p>
                  <h2 className="mt-1 text-2xl font-black">{text("We are waiting for you", "Te estamos esperando")}</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {text("If the email does not appear, resend it and check Spam or Promotions.", "Si Gmail no aparece, usa el reenvío y mira Spam o Promociones.")}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <Label htmlFor="confirmation-email">{text("Registration email", "Email de registro")}</Label>
                <Input
                  id="confirmation-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="tu@email.com"
                  autoComplete="email"
                  className="h-12"
                />
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <Button onClick={resendEmail} disabled={sending} className="h-12 gap-2 font-bold">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {text("Resend email", "Reenviar email")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => checkSession(true)}
                  disabled={checking}
                  className="h-12 gap-2 font-bold"
                >
                  {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {text("I have confirmed", "Ya confirmé")}
                </Button>
              </div>

              {lastSentAt ? (
                <p className="mt-4 text-sm font-medium text-primary">
                  {text("Last resent", "Último reenvío")}: {lastSentAt.toLocaleTimeString(language === "es" ? "es-ES" : "en-GB", { hour: "2-digit", minute: "2-digit" })}
                </p>
              ) : null}

              <div className="mt-6 border-y border-border/80 bg-muted/40 py-4 text-sm leading-6 text-muted-foreground sm:border sm:px-4">
                {text(
                  "If no email arrives, check in Supabase Auth that email delivery is enabled, SMTP is configured when using a custom domain, and the allowed URL includes ",
                  "Si no llega ningún email, revisa en Supabase Auth que el envío esté activo, que el SMTP esté configurado si usas dominio propio y que la URL permitida incluya ",
                )}<strong>/confirm-email</strong>.
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
