import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CalendarDays, Check, Crown, Loader2, Sparkles, Tag, CreditCard, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth/authStore";
import { stripeCheckoutService, type StripePlan } from "@/services/stripeCheckoutService";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";
import { Seo } from "@/components/Seo";
import { useTranslation } from "@/i18n/LanguageProvider";

export default function PricingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile, isPremium, refreshProfile } = useAuthStore();
  const { text } = useTranslation();
  const features = [
    text("Unlimited recipes with no daily limit", "Recetas ilimitadas sin límite diario"),
    text("Weekly meal planner", "Meal planner semanal"),
    text("Complete nutritional macros", "Macros nutricionales completas"),
    text("AI-generated weekly recipes", "Recetas semanales generadas por IA"),
    text("Full access to What's in my fridge", "Acceso completo a Qué hay en mi nevera"),
    text("Unlimited history", "Historial ilimitado"),
    text("Advanced PDF with techniques, mistakes, and variations", "PDF avanzado con técnicas, errores y variaciones"),
    text("Advanced shopping list", "Lista de compra avanzada"),
    text("Dish and step images", "Imagen del plato e imagen por paso"),
  ];
  const [coupon, setCoupon] = useState("");
  const [loading, setLoading] = useState<"coupon" | "verifying" | StripePlan | null>(null);

  const monthlyPrice = useMemo(() => "1 EUR", []);
  const yearlyPrice = useMemo(() => "10 EUR", []);

  useEffect(() => {
    const checkout = searchParams.get("checkout");
    const sessionId = searchParams.get("session_id");
    if (checkout === "cancelled") {
      toast.info(text("Payment cancelled.", "Pago cancelado."));
      setSearchParams({}, { replace: true });
      return;
    }
    if (checkout !== "success" || !sessionId || !user) return;

    let cancelled = false;

    const verifyPayment = async () => {
      setLoading("verifying");
      try {
        for (let attempt = 0; attempt < 8; attempt += 1) {
          const verified = await stripeCheckoutService.verifyCheckoutSession(sessionId, user.uid);
          await refreshProfile();
          if (verified || useAuthStore.getState().isPremium) {
            if (!cancelled) {
              toast.success(text("Payment verified. Your Premium account is active.", "Pago verificado. Tu cuenta Premium está activa."));
              setSearchParams({}, { replace: true });
              navigate("/app", { replace: true });
            }
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        if (!cancelled) {
          toast.warning(text("Payment was received, but Premium is still being activated. Reload in a few seconds.", "El pago se ha recibido, pero Premium aún se está activando. Recarga en unos segundos."));
          setSearchParams({}, { replace: true });
        }
      } catch (error) {
        if (!cancelled) {
          toast.error((error as Error).message || text("The payment could not be verified.", "No se pudo verificar el pago."));
        }
      } finally {
        if (!cancelled) setLoading(null);
      }
    };

    verifyPayment();

    return () => {
      cancelled = true;
    };
  }, [navigate, refreshProfile, searchParams, setSearchParams, text, user]);

  const handleStripe = async (plan: StripePlan) => {
    if (!user) { navigate("/login"); return; }
    setLoading(plan);
    try {
      const checkoutUrl = await stripeCheckoutService.createCheckoutUrl({
        plan,
        userId: user.uid,
        email: user.email,
      });
      window.location.href = checkoutUrl;
    } catch (error) {
      toast.error((error as Error).message || text("The payment could not be started.", "No se pudo iniciar el pago."));
      setLoading(null);
    }
  };

  const handleApplyCoupon = async () => {
    if (!user) { navigate("/login"); return; }
    const couponCode = coupon.trim();
    if (!couponCode) {
      toast.error(text("Enter a code.", "Introduce un código."));
      return;
    }
    setLoading("coupon");
    try {
      const checkoutUrl = await stripeCheckoutService.createCheckoutUrl({
        plan: "yearly",
        userId: user.uid,
        email: user.email,
        couponCode,
      });
      window.location.href = checkoutUrl;
    } catch (e) {
      setLoading(null);
      toast.error((e as Error).message || text("The Stripe coupon could not be applied.", "No se pudo aplicar el cupón en Stripe."));
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <Seo
        title={text("Pricing and plans - NotCooked", "Precios y planes - NotCooked")}
        description={text("NotCooked Premium plans with unlimited recipes, AI meal planning, and advanced PDF export.", "Planes Premium de NotCooked: recetas ilimitadas, meal planner con IA y exportación PDF avanzada. Cancela cuando quieras.")}
        path="/pricing"
      />
      <PageHeader
        title={text("Upgrade to Premium", "Hazte Premium")}
        subtitle={text("Unlimited recipes, AI planner, and advanced exports.", "Recetas ilimitadas, planner con IA y exportación avanzada para cocinar sin fricción.")}
      />

      {isPremium && (
        <Card className="mb-6 flex items-center gap-3 rounded-2xl border-primary/40 bg-primary/5 p-4 animate-fade-in">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-elegant">
            <Crown className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold">{text("You are already Premium", "Ya eres Premium")} {profile?.isCreator ? text("(creator account)", "(cuenta creadora)") : ""}</p>
            <p className="text-sm text-muted-foreground">{text("You have full access to every feature.", "Tienes acceso completo a todas las funciones.")}</p>
          </div>
        </Card>
      )}

      {loading === "verifying" && (
        <Card className="mb-6 flex items-center gap-3 rounded-2xl border-primary/40 bg-primary/5 p-4 animate-fade-in">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Loader2 className="h-5 w-5 animate-spin" />
          </span>
          <div>
            <p className="font-bold">{text("Verifying payment", "Verificando pago")}</p>
            <p className="text-sm text-muted-foreground">{text("We are activating your Premium account.", "Estamos activando tu cuenta Premium.")}</p>
          </div>
        </Card>
      )}

      <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="border-y border-border/80 bg-card p-6 lg:border lg:shadow-soft">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-foreground text-background">
            <Zap className="h-7 w-7" />
          </div>
          <h2 className="mb-3 text-3xl leading-tight">{text("Premium unlocks the complete workflow", "Premium desbloquea el flujo completo")}</h2>
          <p className="text-muted-foreground">
            {text("Generate without a daily limit, plan the week, and turn recipes into clearer cooking sessions.", "Genera sin límite diario, planifica la semana y convierte recetas en sesiones de cocina más claras.")}
          </p>
          <div className="mt-6 space-y-3">
            {features.slice(0, 5).map((feature) => (
              <div key={feature} className="flex items-start gap-3 border-b border-border/80 pb-3 text-sm font-semibold">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <PlanCard
            title={text("Monthly Premium", "Premium Mensual")}
            price={monthlyPrice}
            period={text("/month", "/mes")}
            features={features}
            payLabel={text("Pay by card", "Pagar con tarjeta")}
            instantLabel={text("Premium activated instantly", "Premium activado al instante")}
            icon={<CreditCard className="h-5 w-5" />}
            onStripe={() => handleStripe("monthly")}
            loading={loading === "monthly"}
          />
          <PlanCard
            title={text("Yearly Premium", "Premium Anual")}
            price={yearlyPrice}
            period={text("/year", "/año")}
            highlighted
            ribbon={text("Best offer", "Mejor oferta")}
            originalPrice="12 EUR"
            icon={<CalendarDays className="h-5 w-5" />}
            onStripe={() => handleStripe("yearly")}
            loading={loading === "yearly"}
            features={features}
            payLabel={text("Pay by card", "Pagar con tarjeta")}
            instantLabel={text("Premium activated instantly", "Premium activado al instante")}
          />
        </div>
      </section>

      <Card className="mt-8 rounded-2xl p-5 animate-fade-in">
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Tag className="h-4 w-4" />
          </span>
          {text("Do you have a discount code?", "¿Tienes un código de descuento?")}
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <Input
            value={coupon}
            onChange={(event) => setCoupon(event.target.value)}
            placeholder={text("Enter your code", "Introduce tu código")}
            className="flex-1"
          />
          <Button
            onClick={handleApplyCoupon}
            disabled={!coupon || loading !== null}
            className="bg-primary font-bold text-primary-foreground hover:bg-primary/90"
          >
            {loading === "coupon" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {text("Apply coupon", "Aplicar cupón")}
          </Button>
        </div>
      </Card>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.slice(5).map((feature) => (
          <div key={feature} className="flex items-center gap-2 border-b border-border/80 bg-card/70 px-4 py-3 text-sm font-semibold">
            <Check className="h-4 w-4 text-accent" />
            {feature}
          </div>
        ))}
      </div>
    </div>
  );
}

function PlanCard({
  title, price, period, icon, onStripe, highlighted, ribbon, originalPrice, loading, features, payLabel, instantLabel,
}: {
  title: string;
  price: string;
  period: string;
  icon: ReactNode;
  onStripe: () => void;
  highlighted?: boolean;
  ribbon?: string;
  originalPrice?: string;
  loading?: boolean;
  features: string[];
  payLabel: string;
  instantLabel: string;
}) {
  const { text } = useTranslation();
  return (
    <Card className={cn(
      "motion-enter-soft relative rounded-2xl p-6",
      highlighted ? "border-primary/60 bg-primary/5 ring-2 ring-primary/15" : "bg-card"
    )}>
      {ribbon && (
        <Badge className="absolute -top-3 right-5 rounded-full bg-primary px-3 py-1 text-primary-foreground">{ribbon}</Badge>
      )}
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        {icon}
      </div>
      <h3 className="text-xl font-bold">{title}</h3>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-4xl font-extrabold">{price}</span>
        <span className="text-muted-foreground">{period}</span>
      </div>
      {originalPrice && (
        <p className="mt-1 text-sm text-muted-foreground">
          {text("Before", "Antes")} <span className="line-through">{originalPrice}</span>
        </p>
      )}
      <ul className="mt-6 space-y-2 text-sm">
        {features.slice(0, 5).map((feature) => (
          <li key={feature} className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 text-accent" />{feature}
          </li>
        ))}
      </ul>
      <Button
        onClick={onStripe}
        disabled={loading}
        className="mt-6 w-full bg-primary font-bold text-primary-foreground shadow-elegant hover:bg-primary/90"
      >
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />} {payLabel}
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        {instantLabel}
      </p>
    </Card>
  );
}
