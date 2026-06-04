import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Crown, Loader2, Sparkles, Tag, Smartphone, Mail, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuthStore } from "@/features/auth/authStore";
import { subscriptionService } from "@/services/subscriptionService";
import { BIZUM_PHONE, bizumService } from "@/services/bizumService";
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
  const [loading, setLoading] = useState<"monthly" | "yearly" | "coupon" | null>(null);
  const [phoneLast4, setPhoneLast4] = useState("");

  const monthlyPrice = useMemo(() => "1 €", []);
  const yearlyPrice = useMemo(() => "10 €", []);

  const handleStripe = (plan: "monthly" | "yearly") => {
    if (!user) { navigate("/login"); return; }
    window.location.href = buildStripeUrl(plan, user.uid, user.email);
  };

  const handleCheckout = async (plan: "monthly" | "yearly") => {
    if (!user) { navigate("/login"); return; }
    setLoading(plan);
    try {
      const amount = plan === "monthly" ? 1 : 10;
      await bizumService.create({
        userId: user.uid,
        email: user.email,
        plan,
        amount,
        phoneLast4: phoneLast4 || undefined,
      });
      const mailto = bizumService.buildMailto(plan, amount, user.email);
      window.location.href = mailto;
      toast.success("Solicitud registrada. Envía el Bizum y recibirás Premium en cuanto se confirme.");
    } catch (e) {
      toast.error((e as Error).message || "No se pudo registrar la solicitud.");
    } finally {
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
        title="Precios y planes — ChefIA Pro"
        description="Planes Premium de ChefIA Pro: recetas ilimitadas, meal planner, batch cooking y exportación PDF avanzada. Cancela cuando quieras."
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
          ctaText="Solicitar con Bizum"
          loading={loading === "monthly"}
          onCta={() => handleCheckout("monthly")}
          onStripe={() => handleStripe("monthly")}
        />
        <PlanCard
          title="Premium Anual"
          price={yearlyPrice}
          period="/año"
          highlighted
          ribbon="Mejor oferta"
          originalPrice="12 €"
          ctaText="Solicitar con Bizum"
          loading={loading === "yearly"}
          onCta={() => handleCheckout("yearly")}
          onStripe={() => handleStripe("yearly")}
        />
      </div>

      <Card className="mt-8 p-5 animate-fade-in">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Smartphone className="h-4 w-4 text-primary" /> Cómo pagar con Bizum
        </div>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Envía un Bizum por el importe del plan al número <span className="font-semibold text-foreground">{BIZUM_PHONE}</span>.</li>
          <li>En el concepto del Bizum escribe tu email de la cuenta.</li>
          <li>Pulsa "Solicitar con Bizum" — se registra tu solicitud y se abre un correo prerellenado.</li>
          <li>Tu Premium se activa manualmente en cuanto se verifique el pago (normalmente en pocas horas).</li>
        </ol>
        <div className="mt-3 max-w-xs">
          <label className="text-xs text-muted-foreground">Últimos 4 dígitos de tu teléfono (opcional, ayuda a identificarte)</label>
          <Input
            value={phoneLast4}
            maxLength={4}
            inputMode="numeric"
            onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="0000"
            className="mt-1"
          />
        </div>
        <Button variant="outline" size="sm" className="mt-3" asChild>
          <a href={`mailto:${"castellanomateossara@gmail.com"}?subject=Solicitud%20Premium%20Bizum`}>
            <Mail className="mr-2 h-4 w-4" /> Contactar directamente
          </a>
        </Button>
      </Card>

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
  title, price, period, ctaText, onCta, onStripe, loading, highlighted, ribbon, originalPrice,
}: {
  title: string;
  price: string;
  period: string;
  ctaText: string;
  onCta: () => void;
  onStripe?: () => void;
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
      {onStripe && (
        <Button
          onClick={onStripe}
          variant="outline"
          className="mt-2 w-full"
        >
          <CreditCard className="mr-2 h-4 w-4" /> Pagar con tarjeta (instantáneo)
        </Button>
      )}
      <p className="mt-2 text-center text-xs text-muted-foreground">
        Tarjeta = Premium al instante · Bizum = activación manual
      </p>
    </Card>
  );
}