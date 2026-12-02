import { useCallback, useEffect, useRef, useState } from 'react';
import type { DifficultyId, PositionRecord, PositionsPayload } from '../types/game';
import { pickNextPosition } from '../config/difficulties';

export interface UsePositionsResult {
  positions: PositionRecord[];
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  reload: () => void;
  drawPosition: (difficulty: DifficultyId) => PositionRecord | null;
}

export function usePositions(): UsePositionsResult {
  const [positions, setPositions] = useState<PositionRecord[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError(null);

    const url = `${import.meta.env.BASE_URL}positions.json`;
    fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load positions (${res.status})`);
        }
        return res.json() as Promise<PositionsPayload>;
      })
      .then((payload) => {
        if (cancelled) return;
        if (!payload || !Array.isArray(payload.positions) || payload.positions.length === 0) {
          throw new Error('Positions dataset is empty or invalid');
        }
        setPositions(payload.positions);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Could not load training positions';
        setError(message);
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const reload = useCallback(() => {
    setReloadToken((t) => t + 1);
  }, []);

  const drawPosition = useCallback(
    (difficulty: DifficultyId): PositionRecord | null => {
      const bucketItems = positions.filter((p) => p.bucket === difficulty);
      if (bucketItems.length === 0) {
        return null;
      }

      const next = pickNextPosition(positions, difficulty, seenIdsRef.current);
      if (!next) {
        return null;
      }

      // If every position in this bucket had been seen, reset only this bucket's seen markers
      const hadUnseen = bucketItems.some((p) => !seenIdsRef.current.has(p.id));
      if (!hadUnseen) {
        for (const item of bucketItems) {
          seenIdsRef.current.delete(item.id);
        }
      }
      seenIdsRef.current.add(next.id);
      return next;
    },
    [positions],
  );

  return { positions, status, error, reload, drawPosition };
}
