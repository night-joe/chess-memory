import type {
  BoardMap,
  FileLetter,
  PieceCode,
  PieceColor,
  RankNumber,
  Square,
} from '../types/game';

export const FILES: readonly FileLetter[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS_DESC: readonly RankNumber[] = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const ALL_SQUARES: readonly Square[] = RANKS_DESC.flatMap((rank) =>
  FILES.map((file) => `${file}${rank}` as Square),
);

export const WHITE_PIECES: readonly PieceCode[] = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP'];
export const BLACK_PIECES: readonly PieceCode[] = ['bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];

const FEN_CHAR_TO_PIECE: Record<string, PieceCode> = {
  P: 'wP',
  N: 'wN',
  B: 'wB',
  R: 'wR',
  Q: 'wQ',
  K: 'wK',
  p: 'bP',
  n: 'bN',
  b: 'bB',
  r: 'bR',
  q: 'bQ',
  k: 'bK',
};

export function isLightSquare(square: Square): boolean {
  const fileIndex = FILES.indexOf(square[0] as FileLetter);
  const rankNumber = Number(square[1]);
  // a1 is fileIndex 0, rank 1 -> (0 + 1) % 2 === 1 -> dark square; a8 is light
  return (fileIndex + rankNumber) % 2 === 0;
}

export function getOrderedBoardSquares(orientation: PieceColor = 'w'): Square[] {
  if (orientation === 'w') {
    return [...ALL_SQUARES];
  }
  const filesReversed = [...FILES].reverse();
  const ranksAsc = [...RANKS_DESC].reverse();
  return ranksAsc.flatMap((rank) => filesReversed.map((file) => `${file}${rank}` as Square));
}

export function parseFenBoard(fen: string): { board: BoardMap; totalPieces: number } {
  const trimmed = fen.trim();
  if (!trimmed) {
    throw new Error('FEN string cannot be empty');
  }

  const placement = trimmed.split(/\s+/)[0];
  const rows = placement.split('/');
  if (rows.length !== 8) {
    throw new Error(`Invalid FEN: expected 8 ranks, got ${rows.length}`);
  }

  const board: BoardMap = {};
  let totalPieces = 0;

  for (let r = 0; r < 8; r++) {
    const row = rows[r];
    const rank = RANKS_DESC[r];
    let fileIdx = 0;

    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        fileIdx += Number(ch);
      } else {
        const piece = FEN_CHAR_TO_PIECE[ch];
        if (!piece) {
          throw new Error(`Invalid FEN character '${ch}' in rank ${rank}`);
        }
        if (fileIdx >= 8) {
          throw new Error(`Invalid FEN: rank ${rank} exceeds 8 squares`);
        }
        const sq = `${FILES[fileIdx]}${rank}` as Square;
        board[sq] = piece;
        totalPieces += 1;
        fileIdx += 1;
      }
    }

    if (fileIdx !== 8) {
      throw new Error(`Invalid FEN: rank ${rank} has ${fileIdx} squares instead of 8`);
    }
  }

  return { board, totalPieces };
}
