import { useCallback, useEffect, useRef, useState } from "react";

export function useStepTimer(
  initialSeconds: number,
  options?: { onComplete?: () => void },
) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [running, setRunning] = useState(false);
  const endTimeRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(options?.onComplete);

  useEffect(() => {
    onCompleteRef.current = options?.onComplete;
  }, [options?.onComplete]);

  useEffect(() => {
    setSeconds(initialSeconds);
    setRunning(false);
    endTimeRef.current = null;
    completedRef.current = false;
  }, [initialSeconds]);

  useEffect(() => {
    if (!running) return;
    if (!endTimeRef.current) {
      endTimeRef.current = Date.now() + seconds * 1000;
    }

    const tick = () => {
      if (!endTimeRef.current) return;
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining <= 0 && !completedRef.current) {
        completedRef.current = true;
        endTimeRef.current = null;
        setRunning(false);
        onCompleteRef.current?.();
      }
    };

    const interval = window.setInterval(tick, 250);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const start = useCallback(() => {
    if (seconds <= 0) return;
    completedRef.current = false;
    endTimeRef.current = Date.now() + seconds * 1000;
    setRunning(true);
  }, [seconds]);

  const pause = useCallback(() => {
    if (endTimeRef.current) {
      const remaining = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setSeconds(remaining);
    }
    endTimeRef.current = null;
    setRunning(false);
  }, []);

  const reset = useCallback(() => {
    endTimeRef.current = null;
    completedRef.current = false;
    setRunning(false);
    setSeconds(initialSeconds);
  }, [initialSeconds]);

  return { seconds, running, start, pause, reset };
}
