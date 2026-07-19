import { useNavigate } from "react-router-dom";
import { Crown, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PremiumButton } from "@/components/PremiumButton";
import { useTranslation } from "@/i18n/LanguageProvider";

interface PremiumModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}

export function PremiumModal({
  open,
  onOpenChange,
  title,
  description,
  primaryLabel,
  secondaryLabel,
}: PremiumModalProps) {
  const navigate = useNavigate();
  const { text } = useTranslation();
  const resolvedTitle = title ?? text("You have reached the free limit", "Has alcanzado el límite gratuito");
  const resolvedDescription = description ?? text(
    "Upgrade to Premium to generate and save unlimited recipes and unlock every feature.",
    "Hazte Premium para generar y guardar recetas sin límites, además de desbloquear todas las funciones.",
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-elegant">
            <Crown className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center">{resolvedTitle}</DialogTitle>
          <DialogDescription className="text-center">{resolvedDescription}</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> {text("Unlimited AI recipes", "Recetas ilimitadas con IA")}</li>
          <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> {text("Save your entire collection", "Guarda toda tu colección")}</li>
          <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> {text("Future premium features included", "Funciones premium futuras incluidas")}</li>
        </ul>
        <DialogFooter className="sm:justify-center gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>{secondaryLabel ?? text("Not now", "Ahora no")}</Button>
          <PremiumButton onClick={() => { onOpenChange(false); navigate("/pricing"); }}>
            <Crown className="mr-2 h-4 w-4" /> {primaryLabel ?? text("View Premium", "Ver Premium")}
          </PremiumButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
