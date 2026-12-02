export type DifficultyId = 'beginner' | 'easy' | 'medium' | 'hard' | 'master';

export type GamePhase = 'idle' | 'ready' | 'memorize' | 'recall' | 'reveal';

export type PieceColor = 'w' | 'b';

export type PieceType = 'P' | 'N' | 'B' | 'R' | 'Q' | 'K';

export type PieceCode = `${PieceColor}${PieceType}`;

export type FileLetter = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';

export type RankNumber = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';

export type Square = `${FileLetter}${RankNumber}`;

export type BoardMap = Partial<Record<Square, PieceCode>>;

export type SquareDiffStatus = 'exact' | 'wrong_piece' | 'extra' | 'missed' | 'empty';

export type HintType = 'square' | 'piece' | 'both';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  description: string;
  minPieces: number;
  maxPieces: number;
  minMemorizeSec: number;
  maxMemorizeSec: number;
  recallSec: number;
  hintsAllowed: number;
  squareHintCount: number;
  multiplier: number;
}

export interface PositionMeta {
  white: string;
  black: string;
  whiteElo: string | null;
  blackElo: string | null;
  event: string;
  date: string;
  opening: string;
  result: string;
  timeControl: string;
}

export interface PositionRecord {
  id: string;
  bucket: DifficultyId;
  pieceCount: number;
  fen: string;
  sideToMove: PieceColor;
  moveNumber: number;
  lastMove: {
    from: Square;
    to: Square;
    san: string;
  } | null;
  movesBefore: string[];
  movesAfter: string[];
  meta: PositionMeta;
}

export interface PositionsPayload {
  version: number;
  generatedAt: string;
  source: string;
  gamesScanned: number;
  countsByBucket: Record<DifficultyId, number>;
  positions: PositionRecord[];
}

export interface HintUsage {
  type: HintType;
  cost: number;
  squares?: Square[];
  piece?: PieceCode;
}

export interface SquareDiffEntry {
  square: Square;
  status: SquareDiffStatus;
  expected: PieceCode | null;
  placed: PieceCode | null;
}

export interface RoundEvaluation {
  diffs: Record<Square, SquareDiffEntry>;
  totalPieces: number;
  exactCount: number;
  wrongPieceCount: number;
  extraCount: number;
  missedCount: number;
  accuracy: number;
  exactPoints: number;
  wrongPiecePoints: number;
  extraPenalty: number;
  perfectBonus: number;
  timeBonus: number;
  hintPenalty: number;
  rawScore: number;
  multiplier: number;
  finalScore: number;
  isPerfect: boolean;
  isUnassistedPerfect: boolean;
  streakQualified: boolean;
  isAutoSubmit: boolean;
  remainingSeconds: number;
}

export interface DifficultyStats {
  bestScore: number;
  currentStreak: number;
  bestStreak: number;
  roundsPlayed: number;
  perfectRounds: number;
  unassistedPerfectRounds: number;
  totalAccuracySum: number;
}

export type StatsStore = Record<DifficultyId, DifficultyStats>;
