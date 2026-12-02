import { describe, expect, it } from 'vitest';
import { getOrderedBoardSquares, isLightSquare, parseFenBoard } from '../fen';

describe('parseFenBoard', () => {
  it('parses the standard starting position (32 pieces)', () => {
    const { board, totalPieces } = parseFenBoard(
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    );
    expect(totalPieces).toBe(32);
    expect(board.a1).toBe('wR');
    expect(board.e1).toBe('wK');
    expect(board.d8).toBe('bQ');
    expect(board.h8).toBe('bR');
    expect(board.e4).toBeUndefined();
  });

  it('parses an endgame FEN cleanly', () => {
    const { board, totalPieces } = parseFenBoard('8/8/2B5/4p1K1/3k1r2/8/8/8 w - - 2 57');
    expect(totalPieces).toBe(5);
    expect(board).toEqual({
      c6: 'wB',
      e5: 'bP',
      g5: 'wK',
      d4: 'bK',
      f4: 'bR',
    });
  });

  it('throws on malformed FEN strings', () => {
    expect(() => parseFenBoard('')).toThrow();
    expect(() => parseFenBoard('8/8/8')).toThrow();
    expect(() => parseFenBoard('9/8/8/8/8/8/8/8 w - - 0 1')).toThrow();
    expect(() => parseFenBoard('8/8/8/8/8/8/8/7X w - - 0 1')).toThrow();
  });
});

describe('board square utilities', () => {
  it('computes square colors correctly', () => {
    expect(isLightSquare('a1')).toBe(false);
    expect(isLightSquare('h1')).toBe(true);
    expect(isLightSquare('a8')).toBe(true);
    expect(isLightSquare('h8')).toBe(false);
  });

  it('orders 64 squares for white and black orientations', () => {
    const white = getOrderedBoardSquares('w');
    const black = getOrderedBoardSquares('b');
    expect(white).toHaveLength(64);
    expect(black).toHaveLength(64);
    expect(white[0]).toBe('a8');
    expect(white[63]).toBe('h1');
    expect(black[0]).toBe('h1');
    expect(black[63]).toBe('a8');
  });
});
