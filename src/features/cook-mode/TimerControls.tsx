import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStepTimer } from "./useStepTimer";

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export function TimerControls({ seconds }: { seconds: number }) {
  const t = useStepTimer(seconds);
  if (!seconds) return null;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card p-6">
      <div className="flex items-center gap-2 text-sm text-muted-foreground"><Timer className="h-4 w-4" />Temporizador</div>
      <div className="text-5xl font-bold tabular-nums text-gradient">{fmt(t.seconds)}</div>
      <div className="flex gap-2">
        {t.running ? (
          <Button variant="outline" onClick={t.pause}><Pause className="mr-2 h-4 w-4" />Pausar</Button>
        ) : (
          <Button onClick={t.start} className="gradient-primary text-primary-foreground"><Play className="mr-2 h-4 w-4" />Iniciar</Button>
        )}
        <Button variant="ghost" onClick={t.reset}><RotateCcw className="mr-2 h-4 w-4" />Reset</Button>
      </div>
    </div>
  );
}