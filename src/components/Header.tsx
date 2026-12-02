import type { DifficultyConfig, GamePhase, StatsStore } from '../types/game';

export interface HeaderProps {
  activeDifficulty: DifficultyConfig | null;
  phase: GamePhase;
  stats: StatsStore;
  onChangeLevel: () => void;
}

export function Header({ activeDifficulty, phase, stats, onChangeLevel }: HeaderProps) {
  const totalRounds = Object.values(stats).reduce((sum, item) => sum + item.roundsPlayed, 0);
  const activeStats = activeDifficulty ? stats[activeDifficulty.id] : null;

  return (
    <header className="border-b border-stone-800 bg-stone-950/90 px-4 py-3 backdrop-blur sm:px-6">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onChangeLevel}
          className="flex items-center gap-2.5 text-left transition hover:opacity-90 focus:outline-none"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600/20 text-base font-bold text-emerald-400 ring-1 ring-emerald-500/40">
            R
          </span>
          <div>
            <span className="text-base font-bold tracking-tight text-stone-100">Recall</span>
            <span className="ml-2 hidden text-xs text-stone-400 sm:inline">
              Chess Memory Trainer
            </span>
          </div>
        </button>

        {activeDifficulty && activeStats && phase !== 'idle' ? (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-stone-700 bg-stone-900 px-2.5 py-1 font-medium text-stone-200">
              {activeDifficulty.label} · {activeDifficulty.multiplier}x
            </span>
            <span
              className={`rounded-full px-2.5 py-1 font-semibold tabular-nums ${
                activeStats.currentStreak > 0
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                  : 'bg-stone-900 text-stone-400 ring-1 ring-stone-800'
              }`}
            >
              Streak: {activeStats.currentStreak}
            </span>
            <span className="rounded-full bg-stone-900 px-2.5 py-1 font-medium text-stone-300 ring-1 ring-stone-800 tabular-nums">
              Best: {activeStats.bestScore}
            </span>
            <button
              type="button"
              onClick={onChangeLevel}
              className="rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 font-medium text-stone-200 transition hover:bg-stone-700"
            >
              Change Level
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-stone-400">
            {totalRounds > 0 && (
              <span className="rounded-full bg-stone-900 px-2.5 py-1 text-stone-300 ring-1 ring-stone-800 tabular-nums">
                Rounds played: {totalRounds}
              </span>
            )}
            <span className="hidden rounded-full bg-stone-900 px-2.5 py-1 text-stone-400 ring-1 ring-stone-800 sm:inline">
              Real Lichess Positions
            </span>
          </div>
        )}
      </div>
    </header>
  );
}
