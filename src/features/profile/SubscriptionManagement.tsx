import { useEffect, useState } from "react";
import { CalendarClock, CreditCard, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SectionCard } from "@/components/SectionCard";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useTranslation } from "@/i18n/LanguageProvider";
import { subscriptionService, type SubscriptionManagementStatus } from "@/services/subscriptionService";

interface SubscriptionManagementProps {
  hasStripeSubscription: boolean;
  isPremium: boolean;
}

export function SubscriptionManagement({ hasStripeSubscription, isPremium }: SubscriptionManagementProps) {
  const { language, text } = useTranslation();
  const [status, setStatus] = useState<SubscriptionManagementStatus | null>(null);
  const [loading, setLoading] = useState(hasStripeSubscription);
  const [statusError, setStatusError] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const loadStatus = () => {
    setLoading(true);
    setStatusError(false);
    return subscriptionService.getManagementStatus()
      .then(setStatus)
      .catch(() => setStatusError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!hasStripeSubscription) return undefined;
    let active = true;
    subscriptionService.getManagementStatus()
      .then((next) => { if (active) setStatus(next); })
      .catch(() => { if (active) setStatusError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [hasStripeSubscription]);

  if (!hasStripeSubscription) return null;

  const endDate = status?.currentPeriodEnd
    ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(new Date(status.currentPeriodEnd))
    : null;

  const cancelSubscription = async () => {
    setCanceling(true);
    try {
      const next = await subscriptionService.cancelAtPeriodEnd();
      setStatus(next);
      setDialogOpen(false);
      toast.success(text("Your subscription will not renew.", "Tu suscripcion no se renovara."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : text("Could not cancel the subscription.", "No se pudo cancelar la suscripcion."));
    } finally {
      setCanceling(false);
    }
  };

  return (
    <SectionCard title={text("Subscription", "Suscripcion")} icon={<CreditCard className="h-5 w-5" />}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="font-medium">{text("Previous subscription", "Suscripción anterior")}</p>
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <Loader2 className="h-4 w-4 animate-spin" />
              {text("Loading subscription...", "Cargando suscripcion...")}
            </p>
          ) : statusError ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-destructive" role="alert">
              <span>{text("Could not load the billing status.", "No se pudo cargar el estado de facturacion.")}</span>
              <Button variant="link" size="sm" className="h-auto p-0 text-current underline" onClick={() => void loadStatus()}>
                {text("Try again", "Reintentar")}
              </Button>
            </div>
          ) : status?.cancelAtPeriodEnd ? (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" />
              {endDate
                ? text(`Access remains active until ${endDate}.`, `El acceso seguira activo hasta el ${endDate}.`)
                : text("Cancellation is scheduled. Access remains active until the end of the billing period.", "La cancelacion esta programada. El acceso seguira activo hasta el final del periodo facturado.")}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {hasStripeSubscription
                ? text("Your subscription renews automatically.", "Tu suscripcion se renueva automaticamente.")
                : text("This Premium access is not billed through Stripe.", "Este acceso Premium no se factura mediante Stripe.")}
            </p>
          )}
        </div>

        {hasStripeSubscription && !loading && !statusError && !status?.cancelAtPeriodEnd && (
          <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
                {text("Cancel subscription", "Cancelar suscripcion")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{text("Cancel your subscription?", "Cancelar tu suscripcion?")}</AlertDialogTitle>
                <AlertDialogDescription>
                  {text(
                    "You will keep Premium access until the end of the current billing period. You will not be charged again.",
                    "Mantendras el acceso Premium hasta que termine el periodo facturado. No se realizara ningun cobro nuevo.",
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={canceling}>{text("Keep subscription", "Mantener suscripcion")}</AlertDialogCancel>
                <AlertDialogAction
                  disabled={canceling}
                  onClick={(event) => {
                    event.preventDefault();
                    void cancelSubscription();
                  }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {canceling && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {canceling ? text("Canceling...", "Cancelando...") : text("Confirm cancellation", "Confirmar cancelacion")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </SectionCard>
  );
}
