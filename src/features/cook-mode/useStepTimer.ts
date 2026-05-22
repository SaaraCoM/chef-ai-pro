import { useEffect, useRef, useState } from "react";

export function useStepTimer(initialSeconds: number) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const ref = useRef<number | null>(null);

  useEffect(() => {
    setSeconds(initialSeconds);
    setRunning(false);
  }, [initialSeconds]);

  useEffect(() => {
    if (!running) return;
    ref.current = window.setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) { setRunning(false); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => { if (ref.current) window.clearInterval(ref.current); };
  }, [running]);

  return {
    seconds,
    running,
    start: () => seconds > 0 && setRunning(true),
    pause: () => setRunning(false),
    reset: () => { setRunning(false); setSeconds(initialSeconds); },
  };
}