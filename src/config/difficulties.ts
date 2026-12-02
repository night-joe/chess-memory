import type { DifficultyConfig, DifficultyId, PositionRecord } from '../types/game';

export const DIFFICULTIES: DifficultyConfig[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    description: 'Endgames & clean structure',
    minPieces: 5,
    maxPieces: 8,
    minMemorizeSec: 20,
    maxMemorizeSec: 30,
    recallSec: 120,
    hintsAllowed: 2,
    squareHintCount: 3,
    multiplier: 1,
  },
  {
    id: 'easy',
    label: 'Easy',
    description: 'Late middlegame clarity',
    minPieces: 9,
    maxPieces: 12,
    minMemorizeSec: 12,
    maxMemorizeSec: 20,
    recallSec: 90,
    hintsAllowed: 3,
    squareHintCount: 3,
    multiplier: 1.5,
  },
  {
    id: 'medium',
    label: 'Medium',
    description: 'Active tactical middlegames',
    minPieces: 13,
    maxPieces: 17,
    minMemorizeSec: 7,
    maxMemorizeSec: 12,
    recallSec: 75,
    hintsAllowed: 3,
    squareHintCount: 2,
    multiplier: 2,
  },
  {
    id: 'hard',
    label: 'Hard',
    description: 'Crowded strategic boards',
    minPieces: 18,
    maxPieces: 22,
    minMemorizeSec: 4,
    maxMemorizeSec: 7,
    recallSec: 60,
    hintsAllowed: 3,
    squareHintCount: 1,
    multiplier: 3,
  },
  {
    id: 'master',
    label: 'Master',
    description: 'Full opening & early battles',
    minPieces: 23,
    maxPieces: 28,
    minMemorizeSec: 3,
    maxMemorizeSec: 5,
    recallSec: 45,
    hintsAllowed: 2,
    squareHintCount: 1,
    multiplier: 5,
  },
];

export const DIFFICULTY_MAP: Record<DifficultyId, DifficultyConfig> = {
  beginner: DIFFICULTIES[0],
  easy: DIFFICULTIES[1],
  medium: DIFFICULTIES[2],
  hard: DIFFICULTIES[3],
  master: DIFFICULTIES[4],
};

export function rollIntInRange(
  min: number,
  max: number,
  rng: () => number = Math.random,
): number {
  const low = Math.ceil(min);
  const high = Math.floor(max);
  return Math.floor(rng() * (high - low + 1)) + low;
}

export function pickNextPosition(
  positions: PositionRecord[],
  difficulty: DifficultyId,
  recentIds: ReadonlySet<string>,
  rng: () => number = Math.random,
): PositionRecord | null {
  const bucketPositions = positions.filter((p) => p.bucket === difficulty);
  if (bucketPositions.length === 0) {
    return null;
  }
  const unseen = bucketPositions.filter((p) => !recentIds.has(p.id));
  const pool = unseen.length > 0 ? unseen : bucketPositions;
  const idx = Math.floor(rng() * pool.length);
  return pool[idx];
}
