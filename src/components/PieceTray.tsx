import type { DragEvent } from 'react';
import type { HintType, PieceCode } from '../types/game';
import { BLACK_PIECES, WHITE_PIECES } from '../lib/fen';
import { HINT_COSTS } from '../lib/scoring';
import { ChessPieceSvg, PIECE_LABELS } from './ChessPieceSvg';

export interface PieceTrayProps {
  selectedPiece: PieceCode | null;
  pulsingPieceHint?: PieceCode | null;
  placedCount: number;
  canUndo: boolean;
  hintsRemaining: number;
  hintsAllowed: number;
  squareHintCount: number;
  canUseSquareHint: boolean;
  canUsePieceHint: boolean;
  canUseBothHint: boolean;
  onSelectPiece: (piece: PieceCode | null) => void;
  onUndo: () => void;
  onClearAll: () => void;
  onSubmitEarly: () => void;
  onUseHint: (type: HintType) => void;
}

export function PieceTray({
  selectedPiece,
  pulsingPieceHint = null,
  placedCount,
  canUndo,
  hintsRemaining,
  hintsAllowed,
  squareHintCount,
  canUseSquareHint,
  canUsePieceHint,
  canUseBothHint,
  onSelectPiece,
  onUndo,
  onClearAll,
  onSubmitEarly,
  onUseHint,
}: PieceTrayProps) {
  const handleTrayDragStart = (e: DragEvent<HTMLButtonElement>, piece: PieceCode) => {
    e.dataTransfer.setData('text/plain', `tray:${piece}`);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const renderPieceRow = (pieces: readonly PieceCode[], label: string) => (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
          {label}
        </span>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {pieces.map((piece) => {
          const isSelected = selectedPiece === piece;
          const isPieceHinted = pulsingPieceHint === piece;
          return (
            <button
              key={piece}
              type="button"
              draggable
              aria-label={PIECE_LABELS[piece]}
              aria-pressed={isSelected}
              data-piece={piece}
              data-piece-hint={isPieceHinted ? 'true' : undefined}
              onClick={() => onSelectPiece(isSelected ? null : piece)}
              onDragStart={(e) => handleTrayDragStart(e, piece)}
              className={`relative flex aspect-square items-center justify-center rounded-lg border p-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isSelected
                  ? 'border-emerald-400 bg-emerald-500/25 ring-2 ring-emerald-400/70'
                  : 'border-stone-600/80 bg-[#4a423b] hover:border-stone-400 hover:bg-[#574e46]'
              } ${isPieceHinted ? 'animate-hint-tray border-sky-400 bg-sky-500/25' : ''}`}
            >
              <ChessPieceSvg piece={piece} className="h-full w-full" />
            </button>
          );
        })}
      </div>
    </div>
  );

  const noHintsLeft = hintsRemaining <= 0;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-stone-800 bg-stone-900/85 p-3.5 shadow-lg touch-manipulation sm:p-4">
      <div className="flex items-center justify-between text-xs text-stone-300">
        <span className="font-medium">
          {selectedPiece ? `Selected: ${PIECE_LABELS[selectedPiece]}` : 'Tap a piece (or drag onto board)'}
        </span>
        <span className="rounded bg-stone-800 px-2 py-0.5 text-stone-300 tabular-nums">
          Placed: {placedCount}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {renderPieceRow(WHITE_PIECES, 'White pieces')}
        {renderPieceRow(BLACK_PIECES, 'Black pieces')}
      </div>

      <p className="text-[11px] text-stone-400">
        Tip: Tap a piece once to place it on multiple squares. Tap the same piece on a square or right-click to remove.
      </p>

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-medium text-stone-200 transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={onClearAll}
          disabled={placedCount === 0}
          className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-2 text-xs font-medium text-stone-200 transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Clear All
        </button>
        <button
          type="button"
          onClick={onSubmitEarly}
          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 active:scale-[0.99]"
        >
          Submit Early
        </button>
      </div>

      <div className="border-t border-stone-800 pt-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-stone-300">
            Hints
          </span>
          <span className="text-xs text-stone-400 tabular-nums">
            {hintsRemaining} / {hintsAllowed} left
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onUseHint('square')}
            disabled={noHintsLeft || !canUseSquareHint}
            className="flex flex-col items-start rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 text-left transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
          >
            <span className="text-[11px] font-semibold text-amber-200 sm:text-xs">Square Hint</span>
            <span className="text-[10px] text-amber-300/80 sm:text-[11px]">
              +{squareHintCount} {squareHintCount === 1 ? 'sq' : 'sqs'} · -{HINT_COSTS.square}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onUseHint('piece')}
            disabled={noHintsLeft || !canUsePieceHint}
            className="flex flex-col items-start rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-2 text-left transition hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
          >
            <span className="text-[11px] font-semibold text-sky-200 sm:text-xs">Piece Hint</span>
            <span className="text-[10px] text-sky-300/80 sm:text-[11px]">
              Glows tray · -{HINT_COSTS.piece}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onUseHint('both')}
            disabled={noHintsLeft || !canUseBothHint}
            className="flex flex-col items-start rounded-lg border border-violet-500/35 bg-violet-500/10 px-2.5 py-2 text-left transition hover:bg-violet-500/20 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
          >
            <span className="text-[11px] font-semibold text-violet-200 sm:text-xs">Piece + Square</span>
            <span className="text-[10px] text-violet-300/80 sm:text-[11px]">
              Reveals 1 · -{HINT_COSTS.both}
            </span>
          </button>
        </div>

        <p className="mt-2 text-[11px] text-stone-500">
          Using any hint waives the unassisted +50 Perfect Board bonus.
        </p>
      </div>
    </div>
  );
}
