import type {
  BoardMap,
  HintType,
  HintUsage,
  RoundEvaluation,
  Square,
  SquareDiffEntry,
  SquareDiffStatus,
} from '../types/game';
import { ALL_SQUARES } from './fen';

export const HINT_COSTS: Record<HintType, number> = {
  square: 15,
  piece: 15,
  both: 25,
};

export const EXACT_SQUARE_POINTS = 10;
export const WRONG_PIECE_POINTS = 3;
export const EXTRA_PIECE_PENALTY = 2;
export const PERFECT_BOARD_BONUS = 50;
export const TIME_BONUS_MIN_ACCURACY = 0.5;
export const STREAK_ACCURACY_THRESHOLD = 0.8;

export interface EvaluateRecallInput {
  targetBoard: BoardMap;
  userBoard: BoardMap;
  hintsUsed: readonly HintUsage[];
  remainingSeconds: number;
  isAutoSubmit: boolean;
  multiplier: number;
}

export function evaluateRecall({
  targetBoard,
  userBoard,
  hintsUsed,
  remainingSeconds,
  isAutoSubmit,
  multiplier,
}: EvaluateRecallInput): RoundEvaluation {
  const diffs = {} as Record<Square, SquareDiffEntry>;

  let exactCount = 0;
  let wrongPieceCount = 0;
  let extraCount = 0;
  let missedCount = 0;

  for (const square of ALL_SQUARES) {
    const expected = targetBoard[square] ?? null;
    const placed = userBoard[square] ?? null;

    let status: SquareDiffStatus;
    if (expected && placed === expected) {
      status = 'exact';
      exactCount += 1;
    } else if (expected && placed && placed !== expected) {
      status = 'wrong_piece';
      wrongPieceCount += 1;
    } else if (expected && !placed) {
      status = 'missed';
      missedCount += 1;
    } else if (!expected && placed) {
      status = 'extra';
      extraCount += 1;
    } else {
      status = 'empty';
    }

    diffs[square] = { square, status, expected, placed };
  }

  const totalPieces = exactCount + wrongPieceCount + missedCount;
  const accuracy = totalPieces > 0 ? exactCount / totalPieces : 0;

  const exactPoints = exactCount * EXACT_SQUARE_POINTS;
  const wrongPiecePoints = wrongPieceCount * WRONG_PIECE_POINTS;
  const extraPenalty = extraCount * EXTRA_PIECE_PENALTY;

  const isPerfect = totalPieces > 0 && exactCount === totalPieces && extraCount === 0;
  const isUnassistedPerfect = isPerfect && hintsUsed.length === 0;
  const perfectBonus = isUnassistedPerfect ? PERFECT_BOARD_BONUS : 0;

  const clampedRemaining = Math.max(0, remainingSeconds);
  const isEarlySubmit = !isAutoSubmit && clampedRemaining > 0;
  const timeBonus =
    isEarlySubmit && accuracy >= TIME_BONUS_MIN_ACCURACY
      ? Math.round(clampedRemaining * 0.5 * accuracy)
      : 0;

  const hintPenalty = hintsUsed.reduce((sum, h) => sum + h.cost, 0);

  const rawScore =
    exactPoints + wrongPiecePoints - extraPenalty + perfectBonus + timeBonus - hintPenalty;

  const finalScore = Math.max(0, Math.round(rawScore * multiplier));
  const streakQualified = !isAutoSubmit && accuracy >= STREAK_ACCURACY_THRESHOLD;

  return {
    diffs,
    totalPieces,
    exactCount,
    wrongPieceCount,
    extraCount,
    missedCount,
    accuracy,
    exactPoints,
    wrongPiecePoints,
    extraPenalty,
    perfectBonus,
    timeBonus,
    hintPenalty,
    rawScore,
    multiplier,
    finalScore,
    isPerfect,
    isUnassistedPerfect,
    streakQualified,
    isAutoSubmit,
    remainingSeconds: clampedRemaining,
  };
}
