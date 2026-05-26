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

interface PremiumModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
}

export function PremiumModal({
  open,
  onOpenChange,
  title = "Has alcanzado el límite gratuito",
  description = "Hazte Premium para generar y guardar recetas sin límites, además de desbloquear todas las funciones.",
}: PremiumModalProps) {
  const navigate = useNavigate();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full gradient-primary text-primary-foreground shadow-elegant">
            <Crown className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center">{title}</DialogTitle>
          <DialogDescription className="text-center">{description}</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> Recetas ilimitadas con IA</li>
          <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> Guarda toda tu colección</li>
          <li className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> Funciones premium futuras incluidas</li>
        </ul>
        <DialogFooter className="sm:justify-center gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Ahora no</Button>
          <PremiumButton onClick={() => { onOpenChange(false); navigate("/pricing"); }}>
            <Crown className="mr-2 h-4 w-4" /> Ver Premium
          </PremiumButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}