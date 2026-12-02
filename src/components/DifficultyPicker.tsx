import type { DifficultyId, StatsStore } from '../types/game';
import { DIFFICULTIES } from '../config/difficulties';

export interface DifficultyPickerProps {
  stats: StatsStore;
  orientationMode: 'white' | 'side';
  loading: boolean;
  error: string | null;
  countsByBucket: Record<DifficultyId, number>;
  onSelectDifficulty: (id: DifficultyId) => void;
  onChangeOrientationMode: (mode: 'white' | 'side') => void;
  onRetryLoad: () => void;
}

export function DifficultyPicker({
  stats,
  orientationMode,
  loading,
  error,
  countsByBucket,
  onSelectDifficulty,
  onChangeOrientationMode,
  onRetryLoad,
}: DifficultyPickerProps) {
  return (
    <section className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-100 sm:text-3xl">
            Train whole-board memory
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-stone-400">
            Study a real position from a real game for a few seconds, then rebuild the full 8×8
            board from memory. Submit manually before time runs out with ≥ 80% accuracy to build
            your level streak.
          </p>
        </div>

        <div className="flex items-center gap-1.5 self-start rounded-lg border border-stone-800 bg-stone-900 p-1 text-xs">
          <button
            type="button"
            onClick={() => onChangeOrientationMode('white')}
            className={`rounded-md px-2.5 py-1.5 font-medium transition ${
              orientationMode === 'white'
                ? 'bg-stone-700 text-stone-100'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            White bottom
          </button>
          <button
            type="button"
            onClick={() => onChangeOrientationMode('side')}
            className={`rounded-md px-2.5 py-1.5 font-medium transition ${
              orientationMode === 'side'
                ? 'bg-stone-700 text-stone-100'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Side to move
          </button>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          <span>Could not load positions: {error}</span>
          <button
            type="button"
            onClick={onRetryLoad}
            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {DIFFICULTIES.map((level) => {
          const levelStats = stats[level.id];
          const availableCount = countsByBucket[level.id] ?? 0;
          const disabled = loading || Boolean(error) || availableCount === 0;

          return (
            <button
              key={level.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelectDifficulty(level.id)}
              className="group flex flex-col justify-between rounded-xl border border-stone-800 bg-stone-900/90 p-5 text-left transition hover:border-emerald-500/60 hover:bg-stone-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-stone-100 group-hover:text-emerald-300">
                    {level.label}
                  </h2>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                    {level.multiplier}x
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-400">{level.description}</p>

                <dl className="mt-4 grid grid-cols-2 gap-y-2 text-xs">
                  <div>
                    <dt className="text-stone-500">Pieces</dt>
                    <dd className="font-semibold text-stone-200">
                      {level.minPieces}–{level.maxPieces}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Memorize</dt>
                    <dd className="font-semibold text-stone-200">
                      {level.minMemorizeSec}–{level.maxMemorizeSec}s
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Recall</dt>
                    <dd className="font-semibold text-stone-200">{level.recallSec}s</dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Hints</dt>
                    <dd className="font-semibold text-stone-200">
                      {level.hintsAllowed} ({level.squareHintCount} sq)
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-stone-800 pt-3 text-xs">
                <div className="flex items-center gap-3 tabular-nums">
                  <span
                    className={
                      levelStats.currentStreak > 0
                        ? 'font-semibold text-amber-300'
                        : 'text-stone-400'
                    }
                  >
                    Streak: {levelStats.currentStreak}
                  </span>
                  <span className="text-stone-400">Best: {levelStats.bestScore}</span>
                </div>
                <span className="text-[11px] font-medium text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                  {loading ? 'Loading...' : `${availableCount} pos →`}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
