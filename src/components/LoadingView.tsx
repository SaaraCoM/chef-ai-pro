import { ChefHat } from "lucide-react";

export function LoadingView({ label = "Cargando..." }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-muted-foreground">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span className="kitchen-loader-steam absolute left-7 top-2 h-8 w-2 rounded-full bg-primary/20 [animation-delay:120ms]" />
        <span className="kitchen-loader-steam absolute right-7 top-1 h-9 w-2 rounded-full bg-primary/15 [animation-delay:360ms]" />
        <span className="kitchen-loader-ring absolute h-16 w-16 rounded-full border-2 border-primary/15 border-t-primary" />
        <span className="kitchen-loader-flame flex h-14 w-14 items-center justify-center rounded-3xl gradient-primary text-primary-foreground shadow-elegant">
          <ChefHat className="h-7 w-7" />
        </span>
      </div>
      <div className="text-center">
        <p className="text-sm font-bold text-foreground">{label}</p>
        <div className="mt-3 h-1.5 w-32 overflow-hidden rounded-full bg-primary/12">
          <div className="kitchen-progress-shimmer h-full w-2/3 rounded-full bg-primary" />
        </div>
      </div>
    </div>
  );
}
