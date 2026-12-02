import type {
  DifficultyId,
  DifficultyStats,
  RoundEvaluation,
  StatsStore,
} from '../types/game';

export const STATS_STORAGE_KEY = 'recall.stats.v1';

const DIFFICULTY_IDS: readonly DifficultyId[] = [
  'beginner',
  'easy',
  'medium',
  'hard',
  'master',
];

function emptyLevelStats(): DifficultyStats {
  return {
    bestScore: 0,
    currentStreak: 0,
    bestStreak: 0,
    roundsPlayed: 0,
    perfectRounds: 0,
    unassistedPerfectRounds: 0,
    totalAccuracySum: 0,
  };
}

export function createEmptyStatsStore(): StatsStore {
  return {
    beginner: emptyLevelStats(),
    easy: emptyLevelStats(),
    medium: emptyLevelStats(),
    hard: emptyLevelStats(),
    master: emptyLevelStats(),
  };
}

function getDefaultStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeLevelStats(raw: unknown): DifficultyStats {
  const base = emptyLevelStats();
  if (!raw || typeof raw !== 'object') {
    return base;
  }
  const rec = raw as Record<string, unknown>;
  const num = (key: keyof DifficultyStats): number => {
    const val = rec[key];
    return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 0;
  };
  return {
    bestScore: num('bestScore'),
    currentStreak: num('currentStreak'),
    bestStreak: num('bestStreak'),
    roundsPlayed: num('roundsPlayed'),
    perfectRounds: num('perfectRounds'),
    unassistedPerfectRounds: num('unassistedPerfectRounds'),
    totalAccuracySum: num('totalAccuracySum'),
  };
}

export function loadStats(storage: Storage | null = getDefaultStorage()): StatsStore {
  const empty = createEmptyStatsStore();
  if (!storage) {
    return empty;
  }
  try {
    const raw = storage.getItem(STATS_STORAGE_KEY);
    if (!raw) {
      return empty;
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return empty;
    }
    const store = createEmptyStatsStore();
    for (const id of DIFFICULTY_IDS) {
      store[id] = sanitizeLevelStats(parsed[id]);
    }
    return store;
  } catch {
    return empty;
  }
}

export function saveStats(
  store: StatsStore,
  storage: Storage | null = getDefaultStorage(),
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(STATS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota / private-mode write errors
  }
}

export function recordRoundStats(
  store: StatsStore,
  difficulty: DifficultyId,
  evaluation: Pick<
    RoundEvaluation,
    'finalScore' | 'accuracy' | 'isPerfect' | 'isUnassistedPerfect' | 'streakQualified'
  >,
  storage: Storage | null = getDefaultStorage(),
): StatsStore {
  const prev = store[difficulty];
  const nextStreak = evaluation.streakQualified ? prev.currentStreak + 1 : 0;

  const updated: StatsStore = {
    ...store,
    [difficulty]: {
      bestScore: Math.max(prev.bestScore, evaluation.finalScore),
      currentStreak: nextStreak,
      bestStreak: Math.max(prev.bestStreak, nextStreak),
      roundsPlayed: prev.roundsPlayed + 1,
      perfectRounds: prev.perfectRounds + (evaluation.isPerfect ? 1 : 0),
      unassistedPerfectRounds:
        prev.unassistedPerfectRounds + (evaluation.isUnassistedPerfect ? 1 : 0),
      totalAccuracySum: prev.totalAccuracySum + evaluation.accuracy,
    },
  };

  saveStats(updated, storage);
  return updated;
}

export function resetStats(storage: Storage | null = getDefaultStorage()): StatsStore {
  const empty = createEmptyStatsStore();
  saveStats(empty, storage);
  return empty;
}
