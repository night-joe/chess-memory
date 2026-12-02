import { useEffect, useRef, useState } from 'react';

export interface UseRoundTimerOptions {
  active: boolean;
  durationSeconds: number;
  timerKey: string | number;
  onExpire: () => void;
}

export interface UseRoundTimerResult {
  remainingMs: number;
  displaySeconds: number;
  wholeRemainingSeconds: number;
  progress: number;
}

export function useRoundTimer({
  active,
  durationSeconds,
  timerKey,
  onExpire,
}: UseRoundTimerOptions): UseRoundTimerResult {
  const totalMs = Math.max(0, durationSeconds * 1000);
  const [remainingMs, setRemainingMs] = useState<number>(totalMs);

  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  const expiredRef = useRef(false);

  useEffect(() => {
    expiredRef.current = false;
    setRemainingMs(totalMs);

    if (!active || totalMs <= 0) {
      return;
    }

    const deadline = Date.now() + totalMs;

    const tick = () => {
      const nextRemaining = Math.max(0, deadline - Date.now());
      setRemainingMs(nextRemaining);
      if (nextRemaining <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        onExpireRef.current();
      }
    };

    const intervalId = window.setInterval(tick, 50);
    return () => {
      window.clearInterval(intervalId);
    };
  }, [active, totalMs, timerKey]);

  const progress = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;

  return {
    remainingMs,
    displaySeconds: Math.ceil(remainingMs / 1000),
    wholeRemainingSeconds: Math.floor(remainingMs / 1000),
    progress,
  };
}
