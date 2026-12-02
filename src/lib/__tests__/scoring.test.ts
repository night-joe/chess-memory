import { describe, expect, it } from 'vitest';
import { parseFenBoard } from '../fen';
import { evaluateRecall, HINT_COSTS } from '../scoring';

const ENDGAME_5_FEN = '8/8/2B5/4p1K1/3k1r2/8/8/8 w - - 2 57';

describe('evaluateRecall', () => {
  it('awards full points + unassisted perfect bonus + time bonus on early perfect solve', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const result = evaluateRecall({
      targetBoard: board,
      userBoard: { ...board },
      hintsUsed: [],
      remainingSeconds: 100,
      isAutoSubmit: false,
      multiplier: 1,
    });

    expect(result.exactCount).toBe(5);
    expect(result.accuracy).toBe(1);
    expect(result.perfectBonus).toBe(50);
    expect(result.timeBonus).toBe(50); // 100 * 0.5 * 1.0
    expect(result.finalScore).toBe(150);
    expect(result.isPerfect).toBe(true);
    expect(result.isUnassistedPerfect).toBe(true);
    expect(result.streakQualified).toBe(true);
  });

  it('blocks the 0-piece early-submit time bonus exploit', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const result = evaluateRecall({
      targetBoard: board,
      userBoard: {},
      hintsUsed: [],
      remainingSeconds: 119,
      isAutoSubmit: false,
      multiplier: 5,
    });

    expect(result.exactCount).toBe(0);
    expect(result.timeBonus).toBe(0);
    expect(result.finalScore).toBe(0);
    expect(result.streakQualified).toBe(false);
  });

  it('classifies exact, wrong_piece, extra, and missed squares properly', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const result = evaluateRecall({
      targetBoard: board,
      userBoard: {
        c6: 'wB', // exact (+10)
        e5: 'wP', // wrong_piece (+3)
        g5: 'wK', // exact (+10)
        a1: 'bQ', // extra (-2)
        // d4 & f4 missed (0)
      },
      hintsUsed: [],
      remainingSeconds: 60,
      isAutoSubmit: false,
      multiplier: 2,
    });

    expect(result.exactCount).toBe(2);
    expect(result.wrongPieceCount).toBe(1);
    expect(result.extraCount).toBe(1);
    expect(result.missedCount).toBe(2);
    expect(result.accuracy).toBeCloseTo(2 / 5);
    // accuracy 0.4 < 0.5 -> no time bonus
    expect(result.timeBonus).toBe(0);
    // (20 + 3 - 2) * 2 = 42
    expect(result.finalScore).toBe(42);
    expect(result.diffs.c6.status).toBe('exact');
    expect(result.diffs.e5.status).toBe('wrong_piece');
    expect(result.diffs.a1.status).toBe('extra');
    expect(result.diffs.d4.status).toBe('missed');
  });

  it('scales time bonus proportionally when accuracy >= 0.5', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const result = evaluateRecall({
      targetBoard: board,
      userBoard: {
        c6: 'wB',
        e5: 'bP',
        g5: 'wK',
        d4: 'bK',
      },
      hintsUsed: [],
      remainingSeconds: 50,
      isAutoSubmit: false,
      multiplier: 1.5,
    });

    // 4/5 = 0.8 accuracy; timeBonus = round(50 * 0.5 * 0.8) = 20
    expect(result.accuracy).toBe(0.8);
    expect(result.timeBonus).toBe(20);
    expect(result.streakQualified).toBe(true);
    // (40 + 20) * 1.5 = 90
    expect(result.finalScore).toBe(90);
  });

  it('applies hint costs, waives perfect bonus when hinted, and clamps negative scores at 0', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const assistedPerfect = evaluateRecall({
      targetBoard: board,
      userBoard: { ...board },
      hintsUsed: [{ type: 'both', cost: HINT_COSTS.both, squares: ['c6'], piece: 'wB' }],
      remainingSeconds: 0,
      isAutoSubmit: false,
      multiplier: 1,
    });

    expect(assistedPerfect.isPerfect).toBe(true);
    expect(assistedPerfect.isUnassistedPerfect).toBe(false);
    expect(assistedPerfect.perfectBonus).toBe(0);
    expect(assistedPerfect.hintPenalty).toBe(25);
    expect(assistedPerfect.finalScore).toBe(25); // 50 - 25

    const clamped = evaluateRecall({
      targetBoard: board,
      userBoard: {},
      hintsUsed: [
        { type: 'square', cost: HINT_COSTS.square },
        { type: 'piece', cost: HINT_COSTS.piece },
      ],
      remainingSeconds: 0,
      isAutoSubmit: true,
      multiplier: 3,
    });
    expect(clamped.rawScore).toBe(-30);
    expect(clamped.finalScore).toBe(0);
  });

  it('rejects streak qualification when auto-submitted on timeout even with high accuracy', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const timedOut = evaluateRecall({
      targetBoard: board,
      userBoard: { ...board },
      hintsUsed: [],
      remainingSeconds: 0,
      isAutoSubmit: true,
      multiplier: 1,
    });

    expect(timedOut.accuracy).toBe(1);
    expect(timedOut.timeBonus).toBe(0);
    expect(timedOut.streakQualified).toBe(false);
  });
});
