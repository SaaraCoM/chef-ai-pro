import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function DailyQuotaDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Límite diario de recetas</DialogTitle>
        <DialogDescription>Todos los usuarios pueden generar o importar 10 recetas al día. Si has alcanzado el límite, vuelve mañana. El contador se reinicia a las 00:00 UTC.</DialogDescription>
      </DialogHeader>
      <Button onClick={() => onOpenChange(false)}>Entendido</Button>
    </DialogContent>
  </Dialog>;
}
