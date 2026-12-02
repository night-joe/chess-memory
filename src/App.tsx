import { useCallback, useMemo, useState } from 'react';
import type {
  BoardMap,
  DifficultyId,
  GamePhase,
  HintUsage,
  PieceColor,
  PositionRecord,
  RoundEvaluation,
  StatsStore,
} from './types/game';
import { DIFFICULTY_MAP, rollIntInRange } from './config/difficulties';
import { parseFenBoard } from './lib/fen';
import { evaluateRecall } from './lib/scoring';
import { loadStats, recordRoundStats } from './lib/storage';
import { usePositions } from './hooks/usePositions';
import { Header } from './components/Header';
import { DifficultyPicker } from './components/DifficultyPicker';
import { GameStage } from './components/GameStage';
import { RevealPanel } from './components/RevealPanel';

interface ActiveRound {
  position: PositionRecord;
  targetBoard: BoardMap;
  orientation: PieceColor;
  memorizeDurationSec: number;
  roundKey: number;
}

interface RevealState {
  userBoard: BoardMap;
  evaluation: RoundEvaluation;
  previousBestScore: number;
}

export default function App() {
  const { positions, status, error, reload, drawPosition } = usePositions();
  const [stats, setStats] = useState<StatsStore>(() => loadStats());
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [activeDifficultyId, setActiveDifficultyId] = useState<DifficultyId | null>(null);
  const [orientationMode, setOrientationMode] = useState<'white' | 'side'>('white');
  const [activeRound, setActiveRound] = useState<ActiveRound | null>(null);
  const [revealState, setRevealState] = useState<RevealState | null>(null);
  const [roundCounter, setRoundCounter] = useState(0);

  const countsByBucket = useMemo<Record<DifficultyId, number>>(() => {
    const counts: Record<DifficultyId, number> = {
      beginner: 0,
      easy: 0,
      medium: 0,
      hard: 0,
      master: 0,
    };
    for (const pos of positions) {
      counts[pos.bucket] += 1;
    }
    return counts;
  }, [positions]);

  const activeDifficulty = activeDifficultyId ? DIFFICULTY_MAP[activeDifficultyId] : null;

  const startNewRound = useCallback(
    (difficultyId: DifficultyId) => {
      const nextPos = drawPosition(difficultyId);
      if (!nextPos) return;
      const cfg = DIFFICULTY_MAP[difficultyId];
      const { board } = parseFenBoard(nextPos.fen);
      const memorizeDurationSec = rollIntInRange(cfg.minMemorizeSec, cfg.maxMemorizeSec);
      const orientation: PieceColor = orientationMode === 'side' ? nextPos.sideToMove : 'w';
      const nextKey = roundCounter + 1;

      setRoundCounter(nextKey);
      setActiveDifficultyId(difficultyId);
      setActiveRound({
        position: nextPos,
        targetBoard: board,
        orientation,
        memorizeDurationSec,
        roundKey: nextKey,
      });
      setRevealState(null);
      setPhase('ready');
    },
    [drawPosition, orientationMode, roundCounter],
  );

  const handleStartMemorize = useCallback(() => {
    setPhase('memorize');
  }, []);

  const handleMemorizeComplete = useCallback(() => {
    setPhase('recall');
  }, []);

  const handleSubmitRecall = useCallback(
    (
      userBoard: BoardMap,
      hintsUsed: HintUsage[],
      remainingSeconds: number,
      isAutoSubmit: boolean,
    ) => {
      if (!activeRound || !activeDifficulty) return;
      const evaluation = evaluateRecall({
        targetBoard: activeRound.targetBoard,
        userBoard,
        hintsUsed,
        remainingSeconds,
        isAutoSubmit,
        multiplier: activeDifficulty.multiplier,
      });
      const previousBestScore = stats[activeDifficulty.id].bestScore;
      const updatedStats = recordRoundStats(stats, activeDifficulty.id, evaluation);
      setStats(updatedStats);
      setRevealState({ userBoard, evaluation, previousBestScore });
      setPhase('reveal');
    },
    [activeRound, activeDifficulty, stats],
  );

  const handleChangeLevel = useCallback(() => {
    setPhase('idle');
    setActiveDifficultyId(null);
    setActiveRound(null);
    setRevealState(null);
  }, []);

  const handleNextPosition = useCallback(() => {
    if (!activeDifficultyId) return;
    startNewRound(activeDifficultyId);
  }, [activeDifficultyId, startNewRound]);

  return (
    <div className="flex min-h-screen flex-col bg-stone-950 text-stone-100">
      <Header
        activeDifficulty={activeDifficulty}
        phase={phase}
        stats={stats}
        onChangeLevel={handleChangeLevel}
      />

      <main className="flex flex-1 flex-col">
        {phase === 'idle' && (
          <DifficultyPicker
            stats={stats}
            orientationMode={orientationMode}
            loading={status === 'loading'}
            error={error}
            countsByBucket={countsByBucket}
            onSelectDifficulty={startNewRound}
            onChangeOrientationMode={setOrientationMode}
            onRetryLoad={reload}
          />
        )}

        {(phase === 'ready' || phase === 'memorize' || phase === 'recall') &&
          activeDifficulty &&
          activeRound && (
            <GameStage
              phase={phase}
              difficulty={activeDifficulty}
              position={activeRound.position}
              targetBoard={activeRound.targetBoard}
              orientation={activeRound.orientation}
              memorizeDurationSec={activeRound.memorizeDurationSec}
              roundKey={activeRound.roundKey}
              onStartMemorize={handleStartMemorize}
              onMemorizeComplete={handleMemorizeComplete}
              onSubmitRecall={handleSubmitRecall}
            />
          )}

        {phase === 'reveal' && activeDifficulty && activeRound && revealState && (
          <RevealPanel
            difficulty={activeDifficulty}
            position={activeRound.position}
            targetBoard={activeRound.targetBoard}
            userBoard={revealState.userBoard}
            orientation={activeRound.orientation}
            evaluation={revealState.evaluation}
            levelStats={stats[activeDifficulty.id]}
            previousBestScore={revealState.previousBestScore}
            onNextPosition={handleNextPosition}
            onChangeLevel={handleChangeLevel}
          />
        )}
      </main>
    </div>
  );
}
