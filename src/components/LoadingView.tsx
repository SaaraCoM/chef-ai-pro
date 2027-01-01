import { LoadingPot3D } from "@/components/three/LoadingPot3D";

export function LoadingView({ label = "Cocinando tu vista..." }: { label?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-muted-foreground">
      <LoadingPot3D className="h-44 w-44" />
      <div className="text-center">
        <p className="font-display text-lg font-bold text-foreground">{label}</p>
        <div className="mt-2.5 flex justify-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary animate-bounce" />
          <span className="h-2 w-2 rounded-full bg-[#FFB800] animate-bounce [animation-delay:120ms]" />
          <span className="h-2 w-2 rounded-full bg-accent animate-bounce [animation-delay:240ms]" />
        </div>
      </div>
    </div>
  );
}
