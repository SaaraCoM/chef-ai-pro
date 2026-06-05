import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Crown, Loader2, Sparkles, Tag, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth/authStore";
import { subscriptionService } from "@/services/subscriptionService";
import { PageHeader } from "@/components/PageHeader";
import { cn } from "@/lib/utils";
import { Seo } from "@/components/Seo";

const STRIPE_LINKS = {
  monthly: "https://buy.stripe.com/fZucN792ggup8SwdNL4sE01",
  yearly: "https://buy.stripe.com/7sYfZja6kemh6Ko7pn4sE02",
} as const;

function buildStripeUrl(plan: "monthly" | "yearly", uid?: string, email?: string | null) {
  const u = new URL(STRIPE_LINKS[plan]);
  if (uid) u.searchParams.set("client_reference_id", uid);
  if (email) u.searchParams.set("prefilled_email", email);
  return u.toString();
}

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
  const [loading, setLoading] = useState<"coupon" | null>(null);

  const monthlyPrice = useMemo(() => "1 €", []);
  const yearlyPrice = useMemo(() => "10 €", []);

  const handleStripe = (plan: "monthly" | "yearly") => {
    if (!user) { navigate("/login"); return; }
    window.location.href = buildStripeUrl(plan, user.uid, user.email);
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

      <div className="grid gap-6 md:grid-cols-2">
        <PlanCard
          title="Premium Mensual"
          price={monthlyPrice}
          period="/mes"
          onStripe={() => handleStripe("monthly")}
        />
        <PlanCard
          title="Premium Anual"
          price={yearlyPrice}
          period="/año"
          highlighted
          ribbon="Mejor oferta"
          originalPrice="12 €"
          onStripe={() => handleStripe("yearly")}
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
  title, price, period, onStripe, highlighted, ribbon, originalPrice,
}: {
  title: string;
  price: string;
  period: string;
  onStripe: () => void;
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
        onClick={onStripe}
        className="mt-6 w-full gradient-primary text-primary-foreground shadow-elegant"
      >
        <CreditCard className="mr-2 h-4 w-4" /> Pagar con tarjeta
      </Button>
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Premium activado al instante
      </p>
    </Card>
  );
}