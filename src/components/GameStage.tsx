import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BoardMap,
  DifficultyConfig,
  HintType,
  HintUsage,
  PieceCode,
  PieceColor,
  PositionRecord,
  Square,
} from '../types/game';
import { applyBothHint, applyPieceHint, applySquareHint, canUseHint } from '../lib/hints';
import { HINT_COSTS } from '../lib/scoring';
import { useRoundTimer } from '../hooks/useRoundTimer';
import { ChessBoard } from './ChessBoard';
import { PieceTray } from './PieceTray';

export interface GameStageProps {
  phase: 'ready' | 'memorize' | 'recall';
  difficulty: DifficultyConfig;
  position: PositionRecord;
  targetBoard: BoardMap;
  orientation: PieceColor;
  memorizeDurationSec: number;
  roundKey: number;
  onStartMemorize: () => void;
  onMemorizeComplete: () => void;
  onSubmitRecall: (
    userBoard: BoardMap,
    hintsUsed: HintUsage[],
    remainingSeconds: number,
    isAutoSubmit: boolean,
  ) => void;
}

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function GameStage({
  phase,
  difficulty,
  position,
  targetBoard,
  orientation,
  memorizeDurationSec,
  roundKey,
  onStartMemorize,
  onMemorizeComplete,
  onSubmitRecall,
}: GameStageProps) {
  const [userBoard, setUserBoard] = useState<BoardMap>({});
  const [undoStack, setUndoStack] = useState<BoardMap[]>([]);
  const [selectedPiece, setSelectedPiece] = useState<PieceCode | null>(null);
  const [hintsUsed, setHintsUsed] = useState<HintUsage[]>([]);
  const [hintedSquares, setHintedSquares] = useState<Square[]>([]);
  const [pulsingSquares, setPulsingSquares] = useState<Square[]>([]);
  const [pulsingPieceHint, setPulsingPieceHint] = useState<PieceCode | null>(null);

  const latestUserBoardRef = useRef(userBoard);
  latestUserBoardRef.current = userBoard;
  const latestHintsUsedRef = useRef(hintsUsed);
  latestHintsUsedRef.current = hintsUsed;
  const submittedRef = useRef(false);

  // Reset board & hint state whenever a fresh round starts
  useEffect(() => {
    submittedRef.current = false;
    setUserBoard({});
    setUndoStack([]);
    setSelectedPiece(null);
    setHintsUsed([]);
    setHintedSquares([]);
    setPulsingSquares([]);
    setPulsingPieceHint(null);
  }, [roundKey]);

  // Space / Enter shortcut on Ready screen (ignore other focused interactive controls like Header buttons)
  useEffect(() => {
    if (phase !== 'ready') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('button, a, input, select, textarea') &&
          target.dataset.action !== 'start-memorize'
        ) {
          return;
        }
        e.preventDefault();
        onStartMemorize();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, onStartMemorize]);

  const memorizeTimer = useRoundTimer({
    active: phase === 'memorize',
    durationSeconds: memorizeDurationSec,
    timerKey: `mem-${roundKey}`,
    onExpire: onMemorizeComplete,
  });

  const handleRecallTimeout = useCallback(() => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    onSubmitRecall(latestUserBoardRef.current, latestHintsUsedRef.current, 0, true);
  }, [onSubmitRecall]);

  const recallTimer = useRoundTimer({
    active: phase === 'recall',
    durationSeconds: difficulty.recallSec,
    timerKey: `rec-${roundKey}`,
    onExpire: handleRecallTimeout,
  });

  const commitBoardChange = (nextBoard: BoardMap, placedPiece?: PieceCode) => {
    setUndoStack((prev) => [...prev, userBoard]);
    setUserBoard(nextBoard);
    if (placedPiece && pulsingPieceHint === placedPiece) {
      setPulsingPieceHint(null);
    }
  };

  const handlePlacePiece = (square: Square, piece: PieceCode) => {
    if (userBoard[square] === piece) return;
    commitBoardChange({ ...userBoard, [square]: piece }, piece);
    setPulsingSquares((prev) => prev.filter((sq) => sq !== square));
  };

  const handleRemovePiece = (square: Square) => {
    if (!userBoard[square]) return;
    const next = { ...userBoard };
    delete next[square];
    commitBoardChange(next);
  };

  const handleMovePiece = (from: Square, to: Square) => {
    const moving = userBoard[from];
    if (!moving || from === to) return;
    const next = { ...userBoard };
    delete next[from];
    next[to] = moving;
    commitBoardChange(next);
    setPulsingSquares((prev) => prev.filter((sq) => sq !== to));
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    setUserBoard(prev);
  };

  const handleClearAll = () => {
    if (Object.keys(userBoard).length === 0) return;
    commitBoardChange({});
  };

  const handleSubmitEarly = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    onSubmitRecall(userBoard, hintsUsed, recallTimer.wholeRemainingSeconds, false);
  };

  const hintsRemaining = Math.max(0, difficulty.hintsAllowed - hintsUsed.length);

  const handleUseHint = (type: HintType) => {
    if (hintsRemaining <= 0) return;

    if (type === 'square') {
      const res = applySquareHint({
        targetBoard,
        userBoard,
        hintedSquares,
        count: difficulty.squareHintCount,
      });
      if (!res) return;
      setHintedSquares(res.allHintedSquares);
      setPulsingSquares(res.nextSquares);
      setPulsingPieceHint(null);
      setHintsUsed((prev) => [
        ...prev,
        { type: 'square', cost: HINT_COSTS.square, squares: res.nextSquares },
      ]);
      return;
    }

    if (type === 'piece') {
      const res = applyPieceHint({
        targetBoard,
        userBoard,
        hintedSquares,
        currentPieceHint: pulsingPieceHint,
      });
      if (!res) return;
      setPulsingPieceHint(res.piece);
      setHintsUsed((prev) => [
        ...prev,
        { type: 'piece', cost: HINT_COSTS.piece, piece: res.piece },
      ]);
      return;
    }

    const res = applyBothHint({
      targetBoard,
      userBoard,
      hintedSquares,
    });
    if (!res) return;
    commitBoardChange({ ...userBoard, [res.square]: res.piece });
    setPulsingSquares([res.square]);
    setPulsingPieceHint(null);
    setHintsUsed((prev) => [
      ...prev,
      { type: 'both', cost: HINT_COSTS.both, squares: [res.square], piece: res.piece },
    ]);
  };

  if (phase === 'ready') {
    return (
      <section className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-8">
        <div className="w-full rounded-2xl border border-stone-800 bg-stone-900/90 p-6 text-center shadow-2xl sm:p-8">
          <span className="inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
            {difficulty.label} · {difficulty.multiplier}x Multiplier
          </span>
          <h2 className="mt-4 text-2xl font-bold text-stone-100">
            {position.pieceCount} pieces on the board
          </h2>
          <p className="mt-2 text-sm text-stone-400">
            Side to move: <strong className="text-stone-200">{position.sideToMove === 'w' ? 'White' : 'Black'}</strong>
            {' · '}Board orientation:{' '}
            <strong className="text-stone-200">{orientation === 'w' ? 'White bottom' : 'Black bottom'}</strong>
          </p>

          <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl border border-stone-800 bg-stone-950/70 p-4 text-xs">
            <div>
              <div className="text-stone-500">Memorize</div>
              <div className="mt-1 text-lg font-bold text-amber-300 tabular-nums">
                {memorizeDurationSec}s
              </div>
            </div>
            <div>
              <div className="text-stone-500">Recall</div>
              <div className="mt-1 text-lg font-bold text-stone-100 tabular-nums">
                {difficulty.recallSec}s
              </div>
            </div>
            <div>
              <div className="text-stone-500">Hints</div>
              <div className="mt-1 text-lg font-bold text-stone-100 tabular-nums">
                {difficulty.hintsAllowed}
              </div>
            </div>
          </div>

          <button
            type="button"
            autoFocus
            data-action="start-memorize"
            onClick={onStartMemorize}
            className="mt-6 w-full rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-500 active:scale-[0.99]"
          >
            Start Memorizing (Space)
          </button>
        </div>
      </section>
    );
  }

  if (phase === 'memorize') {
    const secondsText = (memorizeTimer.remainingMs / 1000).toFixed(1);
    return (
      <section className="mx-auto flex w-full max-w-[512px] flex-col items-center gap-4 px-4 py-6">
        <div className="flex w-full items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-amber-500/20 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300 ring-1 ring-amber-500/40">
              Memorize
            </span>
            <span className="text-xs text-stone-400">
              {position.sideToMove === 'w' ? 'White' : 'Black'} to move · {position.pieceCount} pieces
            </span>
          </div>
          <span
            data-testid="memorize-countdown"
            className="text-lg font-bold text-amber-300 tabular-nums"
          >
            {secondsText}s
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
          <div
            className="h-full bg-amber-400 transition-all duration-75 ease-linear"
            style={{ width: `${memorizeTimer.progress * 100}%` }}
          />
        </div>

        <ChessBoard
          board={targetBoard}
          orientation={orientation}
          interactive={false}
          className="mx-auto max-w-[480px]"
        />
      </section>
    );
  }

  const recallClockColor =
    recallTimer.displaySeconds <= 5
      ? 'text-rose-400'
      : recallTimer.displaySeconds <= 15
        ? 'text-amber-300'
        : 'text-emerald-300';

  const recallBarColor =
    recallTimer.displaySeconds <= 5
      ? 'bg-rose-500'
      : recallTimer.displaySeconds <= 15
        ? 'bg-amber-400'
        : 'bg-emerald-500';

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="rounded-md bg-sky-500/20 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-sky-300 ring-1 ring-sky-500/40">
            Recall
          </span>
          <span className="text-xs text-stone-300">
            Target: <strong className="tabular-nums">{position.pieceCount}</strong> pieces ·{' '}
            {orientation === 'w' ? 'White' : 'Black'} bottom
          </span>
        </div>
        <span
          data-testid="recall-countdown"
          className={`text-lg font-bold tabular-nums ${recallClockColor}`}
        >
          {formatClock(recallTimer.displaySeconds)}
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-800">
        <div
          className={`h-full transition-all duration-75 ease-linear ${recallBarColor}`}
          style={{ width: `${recallTimer.progress * 100}%` }}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,480px)_minmax(300px,1fr)]">
        <ChessBoard
          board={userBoard}
          orientation={orientation}
          interactive
          selectedPiece={selectedPiece}
          hintedSquares={hintedSquares}
          pulsingSquares={pulsingSquares}
          onPlacePiece={handlePlacePiece}
          onRemovePiece={handleRemovePiece}
          onMovePiece={handleMovePiece}
          className="mx-auto max-w-[480px]"
        />

        <PieceTray
          selectedPiece={selectedPiece}
          pulsingPieceHint={pulsingPieceHint}
          placedCount={Object.keys(userBoard).length}
          canUndo={undoStack.length > 0}
          hintsRemaining={hintsRemaining}
          hintsAllowed={difficulty.hintsAllowed}
          squareHintCount={difficulty.squareHintCount}
          canUseSquareHint={canUseHint('square', targetBoard, userBoard, hintedSquares)}
          canUsePieceHint={canUseHint('piece', targetBoard, userBoard, hintedSquares)}
          canUseBothHint={canUseHint('both', targetBoard, userBoard, hintedSquares)}
          onSelectPiece={setSelectedPiece}
          onUndo={handleUndo}
          onClearAll={handleClearAll}
          onSubmitEarly={handleSubmitEarly}
          onUseHint={handleUseHint}
        />
      </div>
    </section>
  );
}
