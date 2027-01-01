import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, Pause, Play, RotateCcw, Timer, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { KitchenTimer3D } from "@/components/three/KitchenTimer3D";
import {
  cancelNativeTimerNotification,
  makeNotificationId,
  requestTimerNotificationPermission,
  scheduleNativeTimerNotification,
  triggerTimerCompletionAlert,
  unlockTimerAudio,
} from "@/services/timerAlertService";
import { useStepTimer } from "./useStepTimer";

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, "0")}`;
}

export interface TimerControlsProps {
  seconds: number;
  stepNumber?: number;
  stepLabel?: string;
  recipeTitle?: string;
}

export function TimerControls({
  seconds,
  stepNumber,
  stepLabel,
  recipeTitle,
}: TimerControlsProps) {
  const [soundEnabled, setSoundEnabled] = useState(true);

  const alertCtx = useMemo(
    () => ({ stepNumber, stepLabel, recipeTitle }),
    [stepNumber, stepLabel, recipeTitle],
  );

  const notificationId = useMemo(
    () => makeNotificationId(`${recipeTitle ?? "notcooked"}-${stepNumber ?? 0}-${seconds}`),
    [recipeTitle, stepNumber, seconds],
  );

  const handleComplete = useCallback(() => {
    const copy = triggerTimerCompletionAlert(alertCtx, { soundEnabled });
    toast.success(copy.title, { description: copy.body, duration: 8000 });
  }, [alertCtx, soundEnabled]);

  const t = useStepTimer(seconds, { onComplete: handleComplete });

  useEffect(() => {
    return () => {
      void cancelNativeTimerNotification(notificationId);
    };
  }, [notificationId]);

  if (!seconds) return null;
  const done = t.seconds === 0;

  const handleStart = () => {
    unlockTimerAudio();
    void requestTimerNotificationPermission();
    void scheduleNativeTimerNotification(notificationId, alertCtx, t.seconds);
    t.start();
  };

  const handlePause = () => {
    void cancelNativeTimerNotification(notificationId);
    t.pause();
  };

  const handleReset = () => {
    void cancelNativeTimerNotification(notificationId);
    t.reset();
  };

  const handleTestSound = () => {
    unlockTimerAudio();
    triggerTimerCompletionAlert(alertCtx, { soundEnabled: true });
  };

  return (
    <div className="flex flex-col items-center gap-3 rounded-3xl border border-border/60 bg-card/85 p-6 shadow-glass">
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
          <Timer className="h-3.5 w-3.5" />
          {done ? "¡Listo!" : stepNumber ? `Paso ${stepNumber}` : "Temporizador"}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleTestSound}
            aria-label="Probar melodía y aviso de voz"
            title="Probar melodía y voz"
            className="h-8 w-8 rounded-xl text-muted-foreground hover:text-primary"
          >
            <Bell className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? "Silenciar aviso" : "Activar sonido y voz"}
            title={soundEnabled ? "Sonido y voz activos" : "Silenciado"}
            className="h-8 w-8 rounded-xl text-muted-foreground hover:text-foreground"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-primary" /> : <VolumeX className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      <KitchenTimer3D totalSeconds={seconds} remainingSeconds={t.seconds} running={t.running} />

      <div className="font-display text-5xl font-bold tabular-nums text-foreground">
        {fmt(t.seconds)}
      </div>

      <div className="flex gap-2">
        {t.running ? (
          <Button variant="outline" onClick={handlePause} className="rounded-xl">
            <Pause className="mr-2 h-4 w-4" />Pausar
          </Button>
        ) : (
          <Button
            onClick={handleStart}
            disabled={done}
            className="rounded-xl gradient-primary font-semibold text-primary-foreground shadow-sm"
          >
            <Play className="mr-2 h-4 w-4" />Iniciar
          </Button>
        )}
        <Button variant="ghost" onClick={handleReset} className="rounded-xl">
          <RotateCcw className="mr-2 h-4 w-4" />Reset
        </Button>
      </div>
    </div>
  );
}
