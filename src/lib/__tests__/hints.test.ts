import { describe, expect, it } from 'vitest';
import { parseFenBoard } from '../fen';
import { applyBothHint, applyPieceHint, applySquareHint, canUseHint } from '../hints';

const ENDGAME_5_FEN = '8/8/2B5/4p1K1/3k1r2/8/8/8 w - - 2 57';

describe('hint engine', () => {
  it('advances Square Hint to next unhinted target squares without repeats', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const userBoard = { c6: 'wB' as const }; // 4 remaining: e5, g5, d4, f4

    const first = applySquareHint({
      targetBoard: board,
      userBoard,
      hintedSquares: [],
      count: 3,
      rng: () => 0.1,
    });
    expect(first).not.toBeNull();
    expect(first!.nextSquares).toHaveLength(3);
    expect(first!.nextSquares).not.toContain('c6');

    const second = applySquareHint({
      targetBoard: board,
      userBoard,
      hintedSquares: first!.allHintedSquares,
      count: 3,
      rng: () => 0.1,
    });
    expect(second).not.toBeNull();
    expect(second!.nextSquares).toHaveLength(1); // Only 1 remaining
    expect(first!.nextSquares).not.toContain(second!.nextSquares[0]);
    expect(second!.allHintedSquares).toHaveLength(4);

    // Exhausted once all unplaced target squares are hinted
    const third = applySquareHint({
      targetBoard: board,
      userBoard,
      hintedSquares: second!.allHintedSquares,
      count: 3,
    });
    expect(third).toBeNull();
    expect(canUseHint('square', board, userBoard, second!.allHintedSquares)).toBe(false);
  });

  it('prefers hinted squares for Piece Hint when available', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const res = applyPieceHint({
      targetBoard: board,
      userBoard: {},
      hintedSquares: ['f4'],
      rng: () => 0.5,
    });
    expect(res).toEqual({ piece: 'bR', targetSquare: 'f4' });
  });

  it('avoids repeating the same Piece Hint type when another missing piece exists', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const res = applyPieceHint({
      targetBoard: board,
      userBoard: {},
      hintedSquares: [],
      currentPieceHint: 'bR',
      rng: () => 0,
    });
    expect(res).not.toBeNull();
    expect(res!.piece).not.toBe('bR');
  });

  it('reveals both square and piece for Option 3, prioritizing hinted unplaced squares', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    const both = applyBothHint({
      targetBoard: board,
      userBoard: {},
      hintedSquares: ['e5'],
      rng: () => 0.2,
    });
    expect(both).toEqual({ square: 'e5', piece: 'bP' });
  });

  it('disables all hints once board is completely solved', () => {
    const { board } = parseFenBoard(ENDGAME_5_FEN);
    expect(canUseHint('square', board, board, [])).toBe(false);
    expect(canUseHint('piece', board, board, [])).toBe(false);
    expect(canUseHint('both', board, board, [])).toBe(false);
    expect(applyBothHint({ targetBoard: board, userBoard: board, hintedSquares: [] })).toBeNull();
  });
});
