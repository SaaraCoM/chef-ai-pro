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
    <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-border bg-gradient-to-b from-secondary/40 to-card p-6">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-primary">
        <Timer className="h-4 w-4" />
        {done ? "¡Tiempo cumplido!" : "Temporizador 3D"}
      </div>
      <KitchenTimer3D totalSeconds={seconds} remainingSeconds={t.seconds} running={t.running} />
      <div className="font-display text-5xl font-bold tabular-nums text-foreground">
        {fmt(t.seconds)}
      </div>
      <div className="flex gap-2">
        {t.running ? (
          <Button variant="outline" onClick={t.pause} className="rounded-2xl border-2 font-bold">
            <Pause className="mr-2 h-4 w-4" />Pausar
          </Button>
        ) : (
          <Button
            onClick={t.start}
            className="rounded-2xl gradient-primary font-bold text-primary-foreground shadow-[0_4px_0_hsl(var(--primary-deep))] active:translate-y-0.5"
          >
            <Play className="mr-2 h-4 w-4" />Iniciar
          </Button>
        )}
        <Button variant="ghost" onClick={t.reset} className="rounded-2xl font-bold">
          <RotateCcw className="mr-2 h-4 w-4" />Reset
        </Button>
      </div>
    </div>
  );
}
