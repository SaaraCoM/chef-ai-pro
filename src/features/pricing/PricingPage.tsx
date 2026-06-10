import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CalendarDays, Check, Crown, Loader2, Sparkles, Tag, CreditCard, Wallet, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth/authStore";
import { stripeCheckoutService, type StripePlan } from "@/services/stripeCheckoutService";
import { paypalCheckoutService, type PayPalPlan } from "@/services/paypalCheckoutService";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";
import { Seo } from "@/components/Seo";

const features = [
  "Recetas ilimitadas sin limite diario",
  "Meal planner semanal",
  "Macros nutricionales completas",
  "Batch cooking",
  "Acceso completo a Que hay en mi nevera",
  "Historial ilimitado",
  "PDF avanzado con tecnicas, errores y variaciones",
  "Lista de compra avanzada",
  "Imagen del plato e imagen por paso",
];

export default function PricingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile, isPremium, refreshProfile } = useAuthStore();
  const [coupon, setCoupon] = useState("");
  const [loading, setLoading] = useState<"coupon" | "verifying" | StripePlan | `paypal-${PayPalPlan}` | null>(null);

  const monthlyPrice = useMemo(() => "1 EUR", []);
  const yearlyPrice = useMemo(() => "10 EUR", []);

  useEffect(() => {
    const checkout = searchParams.get("checkout");
    const sessionId = searchParams.get("session_id");
    const paypal = searchParams.get("paypal");
    const paypalOrderId = searchParams.get("subscription_id") || searchParams.get("token") || searchParams.get("order_id");
    const paypalPlan = searchParams.get("plan") === "yearly" ? "yearly" : "monthly";
    if (checkout === "cancelled") {
      toast.info("Pago cancelado.");
      setSearchParams({}, { replace: true });
      return;
    }
    if (paypal === "cancelled") {
      toast.info("Pago cancelado.");
      setSearchParams({}, { replace: true });
      return;
    }
    if (paypal === "success" && paypalOrderId && user) {
      let cancelled = false;

      const capturePayPal = async () => {
        setLoading("verifying");
        try {
          const captured = await paypalCheckoutService.captureOrder(paypalOrderId, user.uid, paypalPlan, user.email);
          await refreshProfile();
          if (captured || useAuthStore.getState().isPremium) {
            if (!cancelled) {
              toast.success("Pago verificado. Tu cuenta Premium esta activa.");
              setSearchParams({}, { replace: true });
              navigate("/", { replace: true });
            }
            return;
          }
          if (!cancelled) {
            toast.warning("El pago se ha recibido, pero Premium aun se esta activando. Recarga en unos segundos.");
            setSearchParams({}, { replace: true });
          }
        } catch (error) {
          if (!cancelled) {
            toast.error((error as Error).message || "No se pudo verificar el pago con PayPal.");
          }
        } finally {
          if (!cancelled) setLoading(null);
        }
      };

      capturePayPal();

      return () => {
        cancelled = true;
      };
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
              toast.success("Pago verificado. Tu cuenta Premium esta activa.");
              setSearchParams({}, { replace: true });
              navigate("/", { replace: true });
            }
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        if (!cancelled) {
          toast.warning("El pago se ha recibido, pero Premium aun se esta activando. Recarga en unos segundos.");
          setSearchParams({}, { replace: true });
        }
      } catch (error) {
        if (!cancelled) {
          toast.error((error as Error).message || "No se pudo verificar el pago.");
        }
      } finally {
        if (!cancelled) setLoading(null);
      }
    };

    verifyPayment();

    return () => {
      cancelled = true;
    };
  }, [navigate, refreshProfile, searchParams, setSearchParams, user]);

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
      toast.error((error as Error).message || "No se pudo iniciar el pago.");
      setLoading(null);
    }
  };

  const handlePayPal = async (plan: PayPalPlan) => {
    if (!user) { navigate("/login"); return; }
    setLoading(`paypal-${plan}`);
    try {
      const checkoutUrl = await paypalCheckoutService.createCheckoutUrl({
        plan,
        userId: user.uid,
        email: user.email,
      });
      window.location.href = checkoutUrl;
    } catch (error) {
      toast.error((error as Error).message || "No se pudo iniciar el pago con PayPal.");
      setLoading(null);
    }
  };

  const handleApplyCoupon = async () => {
    if (!user) { navigate("/login"); return; }
    const couponCode = coupon.trim();
    if (!couponCode) {
      toast.error("Introduce un codigo.");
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
      toast.error((e as Error).message || "No se pudo aplicar el cupon en Stripe.");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <Seo
        title="Precios y planes - NotCooked"
        description="Planes Premium de NotCooked: recetas ilimitadas, meal planner, batch cooking y exportacion PDF avanzada. Cancela cuando quieras."
        path="/pricing"
      />
      <PageHeader
        title="Hazte Premium"
        subtitle="Recetas ilimitadas, planner, batch cooking y exportacion avanzada para cocinar sin friccion."
      />

      {isPremium && (
        <Card className="mb-6 flex items-center gap-3 rounded-3xl border-primary/40 bg-primary/5 p-4 animate-fade-in">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
            <Crown className="h-5 w-5" />
          </span>
          <div>
            <p className="font-bold">Ya eres Premium {profile?.isCreator ? "(cuenta creadora)" : ""}</p>
            <p className="text-sm text-muted-foreground">Tienes acceso completo a todas las funciones.</p>
          </div>
        </Card>
      )}

      {loading === "verifying" && (
        <Card className="mb-6 flex items-center gap-3 rounded-3xl border-primary/40 bg-primary/5 p-4 animate-fade-in">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Loader2 className="h-5 w-5 animate-spin" />
          </span>
          <div>
            <p className="font-bold">Verificando pago</p>
            <p className="text-sm text-muted-foreground">Estamos activando tu cuenta Premium.</p>
          </div>
        </Card>
      )}

      <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="surface-panel rounded-[2rem] p-6">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-3xl gradient-primary text-primary-foreground shadow-elegant">
            <Zap className="h-7 w-7" />
          </div>
          <h2 className="mb-3 text-3xl leading-tight">Premium desbloquea el flujo completo</h2>
          <p className="text-muted-foreground">
            Genera sin limite diario, planifica la semana y convierte recetas en sesiones de cocina mas claras.
          </p>
          <div className="mt-6 space-y-3">
            {features.slice(0, 5).map((feature) => (
              <div key={feature} className="flex items-start gap-3 rounded-2xl bg-secondary/80 p-3 text-sm font-semibold">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <PlanCard
            title="Premium Mensual"
            price={monthlyPrice}
            period="/mes"
            icon={<CreditCard className="h-5 w-5" />}
            onStripe={() => handleStripe("monthly")}
            onPayPal={() => handlePayPal("monthly")}
            loading={loading === "monthly"}
            paypalLoading={loading === "paypal-monthly"}
          />
          <PlanCard
            title="Premium Anual"
            price={yearlyPrice}
            period="/ano"
            highlighted
            ribbon="Mejor oferta"
            originalPrice="12 EUR"
            icon={<CalendarDays className="h-5 w-5" />}
            onStripe={() => handleStripe("yearly")}
            onPayPal={() => handlePayPal("yearly")}
            loading={loading === "yearly"}
            paypalLoading={loading === "paypal-yearly"}
          />
        </div>
      </section>

      <Card className="mt-8 rounded-[2rem] p-5 animate-fade-in">
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <Tag className="h-4 w-4" />
          </span>
          Tienes un codigo de descuento?
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <Input
            value={coupon}
            onChange={(event) => setCoupon(event.target.value)}
            placeholder="Introduce tu codigo"
            className="flex-1"
          />
          <Button
            onClick={handleApplyCoupon}
            disabled={!coupon || loading !== null}
            className="rounded-2xl gradient-primary font-bold text-primary-foreground"
          >
            {loading === "coupon" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Aplicar cupon
          </Button>
        </div>
      </Card>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.slice(5).map((feature) => (
          <div key={feature} className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-semibold">
            <Check className="h-4 w-4 text-accent" />
            {feature}
          </div>
        ))}
      </div>
    </div>
  );
}

function PlanCard({
  title, price, period, icon, onStripe, onPayPal, highlighted, ribbon, originalPrice, loading, paypalLoading,
}: {
  title: string;
  price: string;
  period: string;
  icon: ReactNode;
  onStripe: () => void;
  onPayPal: () => void;
  highlighted?: boolean;
  ribbon?: string;
  originalPrice?: string;
  loading?: boolean;
  paypalLoading?: boolean;
}) {
  return (
    <Card className={cn(
      "relative rounded-[2rem] p-6 transition-all hover:shadow-elegant animate-fade-in",
      highlighted ? "border-primary/60 bg-primary/5 ring-2 ring-primary/20" : "bg-card"
    )}>
      {ribbon && (
        <Badge className="absolute -top-3 right-5 rounded-full gradient-primary px-3 py-1 text-primary-foreground">{ribbon}</Badge>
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
          Antes <span className="line-through">{originalPrice}</span>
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
        disabled={loading || paypalLoading}
        className="mt-6 w-full rounded-2xl gradient-primary font-bold text-primary-foreground shadow-elegant"
      >
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />} Pagar con tarjeta
      </Button>
      <Button
        onClick={onPayPal}
        disabled={loading || paypalLoading}
        variant="outline"
        className="mt-3 w-full rounded-2xl font-bold"
      >
        {paypalLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wallet className="mr-2 h-4 w-4" />} Pagar con PayPal
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Premium activado al instante
      </p>
    </Card>
  );
}
