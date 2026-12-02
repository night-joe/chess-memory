import { useEffect, useRef, useState } from 'react';
import type {
  BoardMap,
  DifficultyConfig,
  DifficultyStats,
  PieceColor,
  PositionRecord,
  RoundEvaluation,
} from '../types/game';
import { ChessBoard } from './ChessBoard';

export interface RevealPanelProps {
  difficulty: DifficultyConfig;
  position: PositionRecord;
  targetBoard: BoardMap;
  userBoard: BoardMap;
  orientation: PieceColor;
  evaluation: RoundEvaluation;
  levelStats: DifficultyStats;
  previousBestScore: number;
  onNextPosition: () => void;
  onChangeLevel: () => void;
}

type BoardViewMode = 'diff' | 'yours' | 'actual';

interface MovePair {
  moveNumber: number;
  white: string;
  black?: string;
  isLastWhite: boolean;
  isLastBlack: boolean;
}

function groupMovePairs(moves: string[]): MovePair[] {
  const pairs: MovePair[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: moves[i],
      black: moves[i + 1],
      isLastWhite: i === moves.length - 1,
      isLastBlack: i + 1 === moves.length - 1,
    });
  }
  return pairs;
}

export function RevealPanel({
  difficulty,
  position,
  targetBoard,
  userBoard,
  orientation,
  evaluation,
  levelStats,
  previousBestScore,
  onNextPosition,
  onChangeLevel,
}: RevealPanelProps) {
  const [viewMode, setViewMode] = useState<BoardViewMode>('diff');
  const moveListRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = moveListRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [position.id]);

  const accuracyPct = Math.round(evaluation.accuracy * 100);
  const isNewBestScore =
    evaluation.finalScore > 0 && evaluation.finalScore > previousBestScore;
  const lastMoveSquares = position.lastMove
    ? [position.lastMove.from, position.lastMove.to]
    : [];
  const movePairs = groupMovePairs(position.movesBefore);

  const boardToShow = viewMode === 'actual' ? targetBoard : userBoard;
  const diffsToShow = viewMode === 'diff' ? evaluation.diffs : undefined;

  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,480px)_1fr]">
        {/* Left: Board + view switcher */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-stone-800 bg-stone-900 p-1 text-xs">
              {(
                [
                  ['diff', 'Diff View'],
                  ['yours', 'Your Board'],
                  ['actual', 'Actual Board'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-md px-3 py-1.5 font-medium transition ${
                    viewMode === mode
                      ? 'bg-stone-700 text-stone-100'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <ChessBoard
            board={boardToShow}
            orientation={orientation}
            interactive={false}
            diffs={diffsToShow}
            lastMoveSquares={viewMode === 'actual' ? lastMoveSquares : []}
            className="mx-auto max-w-[480px]"
          />

          {viewMode === 'diff' ? (
            <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-stone-300">
              <span className="flex items-center gap-1">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">
                  ✓
                </span>
                Exact (+10)
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-stone-950">
                  ~
                </span>
                Right square (+3)
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                  ×
                </span>
                Extra (-2)
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-stone-700 text-[10px] font-bold text-stone-100">
                  ?
                </span>
                Missed (0)
              </span>
            </div>
          ) : viewMode === 'actual' && position.lastMove ? (
            <div className="flex items-center justify-center gap-2 text-[11px] text-stone-400">
              <span className="inline-block h-3 w-3 rounded-sm bg-sky-400/35 ring-1 ring-sky-400/60" />
              <span>
                Last move highlighted ({position.lastMove.san}: {position.lastMove.from} →{' '}
                {position.lastMove.to})
              </span>
            </div>
          ) : null}
        </div>

        {/* Right: Score + Streak + Original Game Details */}
        <div className="flex flex-col gap-4">
          <div className="rounded-xl border border-stone-800 bg-stone-900/90 p-5 shadow-lg">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-stone-400">
                  {difficulty.label} Score
                </div>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span
                    data-testid="final-score"
                    className="text-3xl font-extrabold text-stone-100 tabular-nums"
                  >
                    {evaluation.finalScore}
                  </span>
                  {isNewBestScore && (
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/40">
                      New Best!
                    </span>
                  )}
                </div>
              </div>

              <div className="text-right">
                <div className="text-xs text-stone-400">Accuracy</div>
                <div className="mt-1 text-xl font-bold text-emerald-300 tabular-nums">
                  {accuracyPct}%{' '}
                  <span className="text-xs font-normal text-stone-400">
                    ({evaluation.exactCount}/{evaluation.totalPieces})
                  </span>
                </div>
              </div>
            </div>

            <div
              data-testid="streak-banner"
              className={`mt-4 rounded-lg px-3 py-2 text-xs font-medium ${
                evaluation.streakQualified
                  ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/30'
                  : 'bg-stone-800/80 text-stone-300 ring-1 ring-stone-700'
              }`}
            >
              {evaluation.streakQualified ? (
                <span>
                  {difficulty.label} Streak: <strong>{levelStats.currentStreak}</strong> (Best:{' '}
                  {levelStats.bestStreak}) — submitted in time with ≥ 80% accuracy!
                </span>
              ) : evaluation.isAutoSubmit ? (
                <span>
                  Time expired — {difficulty.label} streak reset to 0 (submit manually before 0:00
                  with ≥ 80% accuracy).
                </span>
              ) : (
                <span>
                  {accuracyPct}% accuracy — need ≥ 80% to continue {difficulty.label} streak (streak
                  reset to 0).
                </span>
              )}
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-stone-800 pt-3 text-xs">
              <div className="flex justify-between text-stone-300">
                <dt>Exact ({evaluation.exactCount} × 10)</dt>
                <dd className="font-semibold text-emerald-300 tabular-nums">
                  +{evaluation.exactPoints}
                </dd>
              </div>
              <div className="flex justify-between text-stone-300">
                <dt>Right square ({evaluation.wrongPieceCount} × 3)</dt>
                <dd className="font-semibold text-amber-300 tabular-nums">
                  +{evaluation.wrongPiecePoints}
                </dd>
              </div>
              <div className="flex justify-between text-stone-300">
                <dt>Extra ({evaluation.extraCount} × -2)</dt>
                <dd className="font-semibold text-rose-300 tabular-nums">
                  {evaluation.extraPenalty > 0 ? `-${evaluation.extraPenalty}` : '0'}
                </dd>
              </div>
              <div className="flex justify-between text-stone-300">
                <dt>Perfect bonus</dt>
                <dd className="font-semibold text-stone-200 tabular-nums">
                  {evaluation.perfectBonus > 0
                    ? `+${evaluation.perfectBonus}`
                    : evaluation.isPerfect
                      ? 'Waived (hint)'
                      : '0'}
                </dd>
              </div>
              <div className="flex justify-between text-stone-300">
                <dt>Time bonus ({evaluation.remainingSeconds}s)</dt>
                <dd className="font-semibold text-sky-300 tabular-nums">
                  +{evaluation.timeBonus}
                </dd>
              </div>
              <div className="flex justify-between text-stone-300">
                <dt>Hint penalty</dt>
                <dd className="font-semibold text-rose-300 tabular-nums">
                  {evaluation.hintPenalty > 0 ? `-${evaluation.hintPenalty}` : '0'}
                </dd>
              </div>
              <div className="col-span-2 mt-1 flex justify-between border-t border-stone-800 pt-1.5 font-semibold text-stone-100">
                <dt>
                  Multiplier (raw {evaluation.rawScore} × {evaluation.multiplier}x)
                </dt>
                <dd className="tabular-nums">{evaluation.finalScore}</dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onNextPosition}
                className="flex-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                Next Position
              </button>
              <button
                type="button"
                onClick={onChangeLevel}
                className="rounded-xl border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-medium text-stone-200 transition hover:bg-stone-700"
              >
                Change Level
              </button>
            </div>
          </div>

          <div
            data-testid="original-game-details"
            className="rounded-xl border border-stone-800 bg-stone-900/90 p-5 shadow-lg"
          >
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-400">
              Original Game Details
            </h3>
            <div className="mt-2 text-base font-bold text-stone-100">
              {position.meta.white}{' '}
              <span className="text-xs font-normal text-stone-400">
                ({position.meta.whiteElo ?? '?'})
              </span>{' '}
              <span className="text-stone-500">vs</span> {position.meta.black}{' '}
              <span className="text-xs font-normal text-stone-400">
                ({position.meta.blackElo ?? '?'})
              </span>
            </div>
            <div className="mt-1 text-xs font-medium text-emerald-300">{position.meta.opening}</div>

            <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-stone-300">
              <span className="rounded bg-stone-800 px-2 py-0.5">{position.meta.event}</span>
              <span className="rounded bg-stone-800 px-2 py-0.5">{position.meta.date}</span>
              <span className="rounded bg-stone-800 px-2 py-0.5">TC {position.meta.timeControl}</span>
              <span className="rounded bg-stone-800 px-2 py-0.5">Result {position.meta.result}</span>
              <span className="rounded bg-stone-800 px-2 py-0.5">
                Move {position.moveNumber} · {position.sideToMove === 'w' ? 'White' : 'Black'} to move
              </span>
              {position.lastMove && (
                <span className="rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-200">
                  Last: {position.lastMove.san}
                </span>
              )}
            </div>

            {movePairs.length > 0 && (
              <div
                ref={moveListRef}
                className="mt-3 max-h-36 overflow-y-auto rounded-lg border border-stone-800 bg-stone-950/70 p-2.5 text-xs leading-relaxed text-stone-300"
              >
                {movePairs.map((pair) => (
                  <span key={pair.moveNumber} className="mr-2 inline-block">
                    <span className="mr-1 text-stone-500">{pair.moveNumber}.</span>
                    <span
                      className={
                        pair.isLastWhite
                          ? 'rounded bg-amber-500/30 px-1 font-semibold text-amber-200'
                          : ''
                      }
                    >
                      {pair.white}
                    </span>
                    {pair.black && (
                      <>
                        {' '}
                        <span
                          className={
                            pair.isLastBlack
                              ? 'rounded bg-amber-500/30 px-1 font-semibold text-amber-200'
                              : ''
                          }
                        >
                          {pair.black}
                        </span>
                      </>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
