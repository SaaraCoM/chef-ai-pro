import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Crown, Loader2, Sparkles, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth/authStore";
import { isFreeCoupon, subscriptionService } from "@/services/subscriptionService";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";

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
  const { user, profile, isPremium, refreshProfile } = useAuthStore();
  const [coupon, setCoupon] = useState("");
  const [loading, setLoading] = useState<"monthly" | "yearly" | "coupon" | null>(null);

  const couponValid = isFreeCoupon(coupon);
  const monthlyPrice = useMemo(() => (couponValid ? "0 €" : "1 €"), [couponValid]);
  const yearlyPrice = useMemo(() => (couponValid ? "0 €" : "10 €"), [couponValid]);

  const handleCheckout = async (_plan: "monthly" | "yearly") => {
    if (!user) { navigate("/login"); return; }
    if (couponValid) {
      await handleApplyCoupon();
      return;
    }
    // Stripe checkout will be wired in next phase
    toast.info("El pago con tarjeta estará disponible muy pronto. Mientras tanto, puedes usar un cupón.");
  };

  const handleApplyCoupon = async () => {
    if (!user) { navigate("/login"); return; }
    if (!couponValid) {
      toast.error("Cupón no válido.");
      return;
    }
    setLoading("coupon");
    try {
      await subscriptionService.applyFreeCoupon(user.uid);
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

      <div className="grid gap-6 md:grid-cols-2">
        <PlanCard
          title="Premium Mensual"
          price={monthlyPrice}
          period="/mes"
          ctaText="Empezar Premium mensual"
          loading={loading === "monthly" || (loading === "coupon" && couponValid)}
          onCta={() => handleCheckout("monthly")}
        />
        <PlanCard
          title="Premium Anual"
          price={yearlyPrice}
          period="/año"
          highlighted
          ribbon="Mejor oferta"
          originalPrice={couponValid ? undefined : "12 €"}
          ctaText="Empezar Premium anual"
          loading={loading === "yearly" || (loading === "coupon" && couponValid)}
          onCta={() => handleCheckout("yearly")}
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
        {couponValid && (
          <p className="mt-2 text-sm text-primary animate-fade-in">
            Cupón válido. Al activar tendrás Premium sin coste.
          </p>
        )}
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
  title, price, period, ctaText, onCta, loading, highlighted, ribbon, originalPrice,
}: {
  title: string;
  price: string;
  period: string;
  ctaText: string;
  onCta: () => void;
  loading?: boolean;
  highlighted?: boolean;
  ribbon?: string;
  originalPrice?: string;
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
        onClick={onCta}
        disabled={loading}
        className="mt-6 w-full gradient-primary text-primary-foreground shadow-elegant"
      >
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Crown className="mr-2 h-4 w-4" />}
        {ctaText}
      </Button>
    </Card>
  );
}