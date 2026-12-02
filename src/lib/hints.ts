import type { BoardMap, HintType, PieceCode, Square } from '../types/game';
import { ALL_SQUARES } from './fen';

function pickRandomItems<T>(
  items: readonly T[],
  count: number,
  rng: () => number = Math.random,
): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.max(0, count));
}

function getMissingTargetSquares(targetBoard: BoardMap, userBoard: BoardMap): Square[] {
  return ALL_SQUARES.filter((sq) => {
    const expected = targetBoard[sq];
    return Boolean(expected) && userBoard[sq] !== expected;
  });
}

export function getSquareHintCandidates(
  targetBoard: BoardMap,
  userBoard: BoardMap,
  hintedSquares: readonly Square[],
): Square[] {
  const hintedSet = new Set(hintedSquares);
  const unplacedUnhinted = ALL_SQUARES.filter(
    (sq) => Boolean(targetBoard[sq]) && !userBoard[sq] && !hintedSet.has(sq),
  );
  if (unplacedUnhinted.length > 0) {
    return unplacedUnhinted;
  }
  return ALL_SQUARES.filter(
    (sq) => Boolean(targetBoard[sq]) && userBoard[sq] !== targetBoard[sq] && !hintedSet.has(sq),
  );
}

export function canUseHint(
  type: HintType,
  targetBoard: BoardMap,
  userBoard: BoardMap,
  hintedSquares: readonly Square[],
): boolean {
  if (type === 'square') {
    return getSquareHintCandidates(targetBoard, userBoard, hintedSquares).length > 0;
  }
  return getMissingTargetSquares(targetBoard, userBoard).length > 0;
}

export function applySquareHint(params: {
  targetBoard: BoardMap;
  userBoard: BoardMap;
  hintedSquares: readonly Square[];
  count: number;
  rng?: () => number;
}): { nextSquares: Square[]; allHintedSquares: Square[] } | null {
  const { targetBoard, userBoard, hintedSquares, count, rng = Math.random } = params;
  const candidates = getSquareHintCandidates(targetBoard, userBoard, hintedSquares);
  if (candidates.length === 0) {
    return null;
  }

  const nextSquares = pickRandomItems(candidates, count, rng);
  const merged = Array.from(new Set([...hintedSquares, ...nextSquares]));
  return { nextSquares, allHintedSquares: merged };
}

export function applyPieceHint(params: {
  targetBoard: BoardMap;
  userBoard: BoardMap;
  hintedSquares: readonly Square[];
  currentPieceHint?: PieceCode | null;
  rng?: () => number;
}): { piece: PieceCode; targetSquare: Square } | null {
  const {
    targetBoard,
    userBoard,
    hintedSquares,
    currentPieceHint = null,
    rng = Math.random,
  } = params;

  const missing = getMissingTargetSquares(targetBoard, userBoard);
  if (missing.length === 0) {
    return null;
  }

  const hintedSet = new Set(hintedSquares);
  const hintedMissingEmpty = missing.filter((sq) => hintedSet.has(sq) && !userBoard[sq]);
  const hintedMissingAny = missing.filter((sq) => hintedSet.has(sq));
  const emptyMissing = missing.filter((sq) => !userBoard[sq]);

  let pool =
    hintedMissingEmpty.length > 0
      ? hintedMissingEmpty
      : hintedMissingAny.length > 0
        ? hintedMissingAny
        : emptyMissing.length > 0
          ? emptyMissing
          : missing;

  if (currentPieceHint) {
    const distinct = pool.filter((sq) => targetBoard[sq] !== currentPieceHint);
    if (distinct.length > 0) {
      pool = distinct;
    } else {
      const anyDistinct = missing.filter((sq) => targetBoard[sq] !== currentPieceHint);
      if (anyDistinct.length > 0) {
        pool = anyDistinct;
      }
    }
  }

  const [chosenSquare] = pickRandomItems(pool, 1, rng);
  const piece = targetBoard[chosenSquare];
  if (!piece) {
    return null;
  }

  return { piece, targetSquare: chosenSquare };
}

export function applyBothHint(params: {
  targetBoard: BoardMap;
  userBoard: BoardMap;
  hintedSquares: readonly Square[];
  rng?: () => number;
}): { square: Square; piece: PieceCode } | null {
  const { targetBoard, userBoard, hintedSquares, rng = Math.random } = params;
  const missing = getMissingTargetSquares(targetBoard, userBoard);
  if (missing.length === 0) {
    return null;
  }

  const hintedSet = new Set(hintedSquares);
  const hintedUnplaced = missing.filter((sq) => hintedSet.has(sq) && !userBoard[sq]);
  const unplaced = missing.filter((sq) => !userBoard[sq]);

  const pool =
    hintedUnplaced.length > 0 ? hintedUnplaced : unplaced.length > 0 ? unplaced : missing;

  const [square] = pickRandomItems(pool, 1, rng);
  const piece = targetBoard[square];
  if (!piece) {
    return null;
  }

  return { square, piece };
}
