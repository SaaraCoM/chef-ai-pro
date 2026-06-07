import { ChefHat } from "lucide-react";

export function LoadingView({ label = "Cargando..." }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-muted-foreground">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span className="absolute h-20 w-20 rounded-full border border-primary/20 animate-ping" />
        <span className="absolute h-16 w-16 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant animate-float">
          <ChefHat className="h-7 w-7" />
        </span>
      </div>
      <div className="text-center">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <div className="mt-3 flex justify-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" />
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:120ms]" />
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce [animation-delay:240ms]" />
        </div>
      </div>
    </div>
  );
}
