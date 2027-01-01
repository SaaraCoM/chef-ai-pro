import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KitchenTimer3D } from "@/components/three/KitchenTimer3D";
import { useStepTimer } from "./useStepTimer";

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function TimerControls({ seconds }: { seconds: number }) {
  const t = useStepTimer(seconds);
  if (!seconds) return null;
  const done = t.seconds === 0;

  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-border/60 bg-card/85 p-6 shadow-glass">
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
        <Timer className="h-3.5 w-3.5" />
        {done ? "Listo" : "Temporizador"}
      </div>
      <KitchenTimer3D totalSeconds={seconds} remainingSeconds={t.seconds} running={t.running} />
      <div className="font-display text-5xl font-bold tabular-nums text-foreground">
        {fmt(t.seconds)}
      </div>
      <div className="flex gap-2">
        {t.running ? (
          <Button variant="outline" onClick={t.pause} className="rounded-xl">
            <Pause className="mr-2 h-4 w-4" />Pausar
          </Button>
        ) : (
          <Button
            onClick={t.start}
            className="rounded-xl gradient-primary font-semibold text-primary-foreground shadow-sm"
          >
            <Play className="mr-2 h-4 w-4" />Iniciar
          </Button>
        )}
        <Button variant="ghost" onClick={t.reset} className="rounded-xl">
          <RotateCcw className="mr-2 h-4 w-4" />Reset
        </Button>
      </div>
    </div>
  );
}
