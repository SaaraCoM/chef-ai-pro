import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, Crown, Loader2, Sparkles, Tag, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth/authStore";
import { subscriptionService } from "@/services/subscriptionService";
import { stripeCheckoutService, type StripePlan } from "@/services/stripeCheckoutService";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";
import { Seo } from "@/components/Seo";

const features = [
  "Recetas ilimitadas (sin límite diario)",
  "Meal planner semanal",
  "Macros nutricionales completas",
  "Batch cooking",
  "Acceso completo a ¿Qué hay en mi nevera?",
  "Historial ilimitado",
  "PDF avanzado (con técnicas, errores y variaciones)",
  "Lista de compra avanzada",
  "Imagen del plato e imagen por paso",
];

export default function PricingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile, isPremium, refreshProfile } = useAuthStore();
  const [coupon, setCoupon] = useState("");
  const [loading, setLoading] = useState<"coupon" | "verifying" | StripePlan | null>(null);

  const monthlyPrice = useMemo(() => "1 €", []);
  const yearlyPrice = useMemo(() => "10 €", []);

  useEffect(() => {
    const checkout = searchParams.get("checkout");
    const sessionId = searchParams.get("session_id");
    if (checkout === "cancelled") {
      toast.info("Pago cancelado.");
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

  const handleApplyCoupon = async () => {
    if (!user) { navigate("/login"); return; }
    if (!coupon.trim()) {
      toast.error("Introduce un código.");
      return;
    }
    setLoading("coupon");
    try {
      await subscriptionService.applyCoupon(coupon);
      await refreshProfile();
      toast.success("Cupón aplicado correctamente. Tu cuenta Premium está activa.");
      navigate("/", { replace: true });
    } catch (e) {
      toast.error((e as Error).message || "No se pudo aplicar el cupón.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-12">
      <Seo
        title="Precios y planes — NotCooked"
        description="Planes Premium de NotCooked: recetas ilimitadas, meal planner, batch cooking y exportación PDF avanzada. Cancela cuando quieras."
        path="/pricing"
      />
      <PageHeader
        title="Hazte Premium"
        subtitle="Recetas ilimitadas, meal planner y mucho más. Cancela cuando quieras."
      />

      {isPremium && (
        <Card className="mb-6 flex items-center gap-3 border-primary/40 bg-primary/5 p-4 animate-fade-in">
          <Crown className="h-6 w-6 text-primary" />
          <div>
            <p className="font-semibold">Ya eres Premium {profile?.isCreator ? "(cuenta creadora)" : ""}</p>
            <p className="text-sm text-muted-foreground">Tienes acceso completo a todas las funciones.</p>
          </div>
        </Card>
      )}

      {loading === "verifying" && (
        <Card className="mb-6 flex items-center gap-3 border-primary/40 bg-primary/5 p-4 animate-fade-in">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <div>
            <p className="font-semibold">Verificando pago</p>
            <p className="text-sm text-muted-foreground">Estamos activando tu cuenta Premium.</p>
          </div>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <PlanCard
          title="Premium Mensual"
          price={monthlyPrice}
          period="/mes"
          onStripe={() => handleStripe("monthly")}
          loading={loading === "monthly"}
        />
        <PlanCard
          title="Premium Anual"
          price={yearlyPrice}
          period="/año"
          highlighted
          ribbon="Mejor oferta"
          originalPrice="12 €"
          onStripe={() => handleStripe("yearly")}
          loading={loading === "yearly"}
        />
      </div>

      <Card className="mt-8 p-5 animate-fade-in">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Tag className="h-4 w-4 text-primary" />
          ¿Tienes un código de descuento?
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <Input
            value={coupon}
            onChange={(e) => setCoupon(e.target.value)}
            placeholder="¿Tienes un código de descuento?"
            className="flex-1"
          />
          <Button
            onClick={handleApplyCoupon}
            disabled={!coupon || loading !== null}
            className="gradient-primary text-primary-foreground"
          >
            {loading === "coupon" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            Aplicar cupón
          </Button>
        </div>
      </Card>

      <div className="mt-10 grid gap-3 sm:grid-cols-2">
        {features.map((f) => (
          <div key={f} className="flex items-center gap-2 text-sm">
            <Check className="h-4 w-4 text-primary" />
            {f}
          </div>
        ))}
      </div>
    </div>
  );
}

function PlanCard({
  title, price, period, onStripe, highlighted, ribbon, originalPrice, loading,
}: {
  title: string;
  price: string;
  period: string;
  onStripe: () => void;
  highlighted?: boolean;
  ribbon?: string;
  originalPrice?: string;
  loading?: boolean;
}) {
  return (
    <Card className={cn(
      "relative p-6 transition-all hover:shadow-elegant animate-fade-in",
      highlighted && "border-primary/60 ring-2 ring-primary/20"
    )}>
      {ribbon && (
        <Badge className="absolute -top-3 right-4 gradient-primary text-primary-foreground">{ribbon}</Badge>
      )}
      <h3 className="text-xl font-semibold">{title}</h3>
      <div className="mt-4 flex items-baseline gap-2">
        <span className="text-4xl font-bold">{price}</span>
        <span className="text-muted-foreground">{period}</span>
      </div>
      {originalPrice && (
        <p className="mt-1 text-sm text-muted-foreground">
          Antes <span className="line-through">{originalPrice}</span>
        </p>
      )}
      <ul className="mt-6 space-y-2 text-sm">
        {features.slice(0, 5).map((f) => (
          <li key={f} className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 text-primary" />{f}
          </li>
        ))}
      </ul>
      <Button
        onClick={onStripe}
        disabled={loading}
        className="mt-6 w-full gradient-primary text-primary-foreground shadow-elegant"
      >
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CreditCard className="mr-2 h-4 w-4" />} Pagar con tarjeta
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Premium activado al instante
      </p>
    </Card>
  );
}
