import { describe, expect, it } from 'vitest';
import {
  createEmptyStatsStore,
  loadStats,
  recordRoundStats,
  resetStats,
  STATS_STORAGE_KEY,
} from '../storage';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe('stats & streak storage', () => {
  it('handles empty or corrupted storage gracefully', () => {
    const storage = createMemoryStorage();
    expect(loadStats(storage)).toEqual(createEmptyStatsStore());

    storage.setItem(STATS_STORAGE_KEY, '{not-valid-json');
    expect(loadStats(storage)).toEqual(createEmptyStatsStore());
  });

  it('tracks independent streaks and best scores per difficulty level', () => {
    const storage = createMemoryStorage();
    let store = loadStats(storage);

    store = recordRoundStats(
      store,
      'beginner',
      {
        finalScore: 100,
        accuracy: 1,
        isPerfect: true,
        isUnassistedPerfect: true,
        streakQualified: true,
      },
      storage,
    );
    store = recordRoundStats(
      store,
      'beginner',
      {
        finalScore: 85,
        accuracy: 0.8,
        isPerfect: false,
        isUnassistedPerfect: false,
        streakQualified: true,
      },
      storage,
    );
    store = recordRoundStats(
      store,
      'master',
      {
        finalScore: 300,
        accuracy: 0.6,
        isPerfect: false,
        isUnassistedPerfect: false,
        streakQualified: false,
      },
      storage,
    );

    const reloaded = loadStats(storage);
    expect(reloaded.beginner.currentStreak).toBe(2);
    expect(reloaded.beginner.bestStreak).toBe(2);
    expect(reloaded.beginner.bestScore).toBe(100);
    expect(reloaded.beginner.unassistedPerfectRounds).toBe(1);

    expect(reloaded.master.currentStreak).toBe(0);
    expect(reloaded.master.bestScore).toBe(300);

    // Breaking beginner streak preserves bestStreak
    store = recordRoundStats(
      reloaded,
      'beginner',
      {
        finalScore: 20,
        accuracy: 0.4,
        isPerfect: false,
        isUnassistedPerfect: false,
        streakQualified: false,
      },
      storage,
    );
    expect(store.beginner.currentStreak).toBe(0);
    expect(store.beginner.bestStreak).toBe(2);

    const wiped = resetStats(storage);
    expect(wiped).toEqual(createEmptyStatsStore());
    expect(loadStats(storage)).toEqual(createEmptyStatsStore());
  });
});
