import { useState } from 'react';
import type { DragEvent } from 'react';
import type {
  BoardMap,
  PieceCode,
  PieceColor,
  Square,
  SquareDiffEntry,
  SquareDiffStatus,
} from '../types/game';
import { getOrderedBoardSquares, isLightSquare } from '../lib/fen';
import { ChessPieceSvg, PIECE_LABELS } from './ChessPieceSvg';

export interface ChessBoardProps {
  board: BoardMap;
  orientation?: PieceColor;
  interactive?: boolean;
  selectedPiece?: PieceCode | null;
  hintedSquares?: readonly Square[];
  pulsingSquares?: readonly Square[];
  lastMoveSquares?: readonly Square[];
  diffs?: Record<Square, SquareDiffEntry>;
  onPlacePiece?: (square: Square, piece: PieceCode) => void;
  onRemovePiece?: (square: Square) => void;
  onMovePiece?: (from: Square, to: Square) => void;
  className?: string;
}

const DIFF_STYLES: Record<
  Exclude<SquareDiffStatus, 'empty'>,
  { overlay: string; badge: string; symbol: string; label: string }
> = {
  exact: {
    overlay: 'bg-emerald-500/35 ring-2 ring-inset ring-emerald-400',
    badge: 'bg-emerald-600 text-white',
    symbol: '✓',
    label: 'Exact match',
  },
  wrong_piece: {
    overlay: 'bg-amber-400/40 ring-2 ring-inset ring-amber-400',
    badge: 'bg-amber-500 text-stone-950',
    symbol: '~',
    label: 'Right square, wrong piece',
  },
  extra: {
    overlay: 'bg-rose-500/40 ring-2 ring-inset ring-rose-500',
    badge: 'bg-rose-600 text-white',
    symbol: '×',
    label: 'Extra piece',
  },
  missed: {
    overlay: 'bg-stone-900/35 ring-2 ring-inset ring-stone-300/80',
    badge: 'bg-stone-700 text-stone-100',
    symbol: '?',
    label: 'Missed piece',
  },
};

export function ChessBoard({
  board,
  orientation = 'w',
  interactive = false,
  selectedPiece = null,
  hintedSquares = [],
  pulsingSquares = [],
  lastMoveSquares = [],
  diffs,
  onPlacePiece,
  onRemovePiece,
  onMovePiece,
  className = '',
}: ChessBoardProps) {
  const [dragOverSquare, setDragOverSquare] = useState<Square | null>(null);
  const squares = getOrderedBoardSquares(orientation);
  const hintedSet = new Set(hintedSquares);
  const pulsingSet = new Set(pulsingSquares);
  const lastMoveSet = new Set(lastMoveSquares);

  const handleSquareClick = (square: Square) => {
    if (!interactive) {
      return;
    }
    const existing = board[square];
    if (selectedPiece) {
      if (existing === selectedPiece) {
        onRemovePiece?.(square);
      } else {
        onPlacePiece?.(square, selectedPiece);
      }
      return;
    }
    if (existing) {
      onRemovePiece?.(square);
    }
  };

  const handleDragStart = (e: DragEvent<HTMLElement>, square: Square, piece: PieceCode) => {
    if (!interactive) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', `board:${square}:${piece}`);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: DragEvent<HTMLButtonElement>, targetSquare: Square) => {
    if (!interactive) {
      return;
    }
    e.preventDefault();
    setDragOverSquare(null);
    const payload = e.dataTransfer.getData('text/plain');
    if (payload.startsWith('tray:')) {
      const piece = payload.slice(5) as PieceCode;
      if (piece) {
        onPlacePiece?.(targetSquare, piece);
      }
      return;
    }
    if (payload.startsWith('board:')) {
      const [, fromSquare] = payload.split(':');
      if (fromSquare && fromSquare !== targetSquare) {
        onMovePiece?.(fromSquare as Square, targetSquare);
      }
    }
  };

  return (
    <div
      role="grid"
      aria-label="Chess board"
      className={`grid grid-cols-8 grid-rows-8 aspect-square w-full overflow-hidden rounded-lg border-2 border-stone-700 shadow-2xl select-none touch-manipulation ${className}`}
    >
      {squares.map((square, idx) => {
        const isLight = isLightSquare(square);
        const piece = board[square];
        const diff = diffs?.[square];
        const diffMeta = diff && diff.status !== 'empty' ? DIFF_STYLES[diff.status] : null;
        const isPulsing = pulsingSet.has(square);
        const isHinted = hintedSet.has(square);
        const isLastMove = lastMoveSet.has(square);
        const isDragOver = dragOverSquare === square;

        const showRankLabel = idx % 8 === 0;
        const showFileLabel = idx >= 56;
        const coordColor = isLight ? 'text-[#7b5835]' : 'text-[#f2dfc1]';

        // In missed diff state, render ghosted expected piece so the user sees what they forgot
        const renderedPiece =
          diff?.status === 'missed' ? diff.expected : (piece ?? null);
        const isGhostedMissed = diff?.status === 'missed';

        let ariaDescription = `Square ${square}`;
        if (diff && diff.status !== 'empty') {
          const expectedLabel = diff.expected ? PIECE_LABELS[diff.expected] : 'empty';
          const placedLabel = diff.placed ? PIECE_LABELS[diff.placed] : 'empty';
          ariaDescription = `Square ${square}, ${DIFF_STYLES[diff.status].label}: expected ${expectedLabel}, placed ${placedLabel}`;
        } else if (piece) {
          ariaDescription = `Square ${square}, ${PIECE_LABELS[piece]}`;
        } else {
          ariaDescription = `Square ${square}, empty`;
        }

        return (
          <button
            key={square}
            type="button"
            data-square={square}
            data-diff={diff?.status}
            data-hinted={isHinted || isPulsing ? 'true' : undefined}
            aria-label={ariaDescription}
            title={diff && diff.status === 'wrong_piece' && diff.expected ? `Expected ${PIECE_LABELS[diff.expected]}` : undefined}
            onClick={() => handleSquareClick(square)}
            onContextMenu={(e) => {
              if (!interactive) return;
              e.preventDefault();
              if (piece) {
                onRemovePiece?.(square);
              }
            }}
            onDragOver={(e) => {
              if (!interactive) return;
              e.preventDefault();
              if (dragOverSquare !== square) {
                setDragOverSquare(square);
              }
            }}
            onDragLeave={() => {
              if (dragOverSquare === square) {
                setDragOverSquare(null);
              }
            }}
            onDrop={(e) => handleDrop(e, square)}
            className={`relative flex aspect-square h-full w-full min-h-0 min-w-0 items-center justify-center p-0.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              isLight ? 'bg-[#ecd6b2]' : 'bg-[#ad8056]'
            } ${interactive ? 'cursor-pointer hover:brightness-105' : 'cursor-default'}`}
          >
            {isLastMove && !diffMeta && (
              <span className="pointer-events-none absolute inset-0 bg-sky-400/25" />
            )}

            {isHinted && !isPulsing && !piece && (
              <span className="pointer-events-none absolute inset-0.5 rounded-sm bg-amber-400/20 ring-2 ring-inset ring-amber-400/80" />
            )}

            {isPulsing && (
              <span className="pointer-events-none absolute inset-0.5 rounded-sm animate-hint-square" />
            )}

            {diffMeta && (
              <span className={`pointer-events-none absolute inset-0 ${diffMeta.overlay}`} />
            )}

            {isDragOver && (
              <span className="pointer-events-none absolute inset-0 ring-3 ring-inset ring-sky-400 bg-sky-400/20" />
            )}

            {showRankLabel && (
              <span
                className={`pointer-events-none absolute top-0.5 left-1 text-[10px] font-bold leading-none ${coordColor}`}
              >
                {square[1]}
              </span>
            )}

            {showFileLabel && (
              <span
                className={`pointer-events-none absolute bottom-0.5 right-1 text-[10px] font-bold leading-none ${coordColor}`}
              >
                {square[0]}
              </span>
            )}

            {renderedPiece && (
              <span
                draggable={interactive && Boolean(piece)}
                onDragStart={(e) => {
                  if (piece) {
                    handleDragStart(e, square, piece);
                  }
                }}
                className={`relative z-10 flex h-[86%] w-[86%] items-center justify-center ${
                  isGhostedMissed ? 'opacity-45' : ''
                } ${interactive && piece ? 'cursor-grab active:cursor-grabbing' : ''}`}
              >
                <ChessPieceSvg piece={renderedPiece} />
              </span>
            )}

            {diffMeta && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0.5 right-0.5 z-20 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-extrabold leading-none shadow ${diffMeta.badge}`}
              >
                {diffMeta.symbol}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
