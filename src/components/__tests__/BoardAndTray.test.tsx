import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { BoardMap, PieceCode } from '../../types/game';
import { evaluateRecall } from '../../lib/scoring';
import { ChessBoard } from '../ChessBoard';
import { PieceTray } from '../PieceTray';

afterEach(cleanup);

function RecallHarness({ initialBoard = {} as BoardMap }) {
  const [board, setBoard] = useState<BoardMap>(initialBoard);
  const [history, setHistory] = useState<BoardMap[]>([]);
  const [selectedPiece, setSelectedPiece] = useState<PieceCode | null>(null);

  const commit = (next: BoardMap) => {
    setHistory((prev) => [...prev, board]);
    setBoard(next);
  };

  return (
    <div>
      <ChessBoard
        board={board}
        interactive
        selectedPiece={selectedPiece}
        onPlacePiece={(sq, piece) => commit({ ...board, [sq]: piece })}
        onRemovePiece={(sq) => {
          const copy = { ...board };
          delete copy[sq];
          commit(copy);
        }}
        onMovePiece={(from, to) => {
          const moving = board[from];
          if (!moving) return;
          const copy = { ...board };
          delete copy[from];
          copy[to] = moving;
          commit(copy);
        }}
      />
      <PieceTray
        selectedPiece={selectedPiece}
        placedCount={Object.keys(board).length}
        canUndo={history.length > 0}
        hintsRemaining={2}
        hintsAllowed={3}
        squareHintCount={2}
        canUseSquareHint
        canUsePieceHint
        canUseBothHint
        onSelectPiece={setSelectedPiece}
        onUndo={() => {
          if (history.length === 0) return;
          const prev = history[history.length - 1];
          setHistory((h) => h.slice(0, -1));
          setBoard(prev);
        }}
        onClearAll={() => commit({})}
        onSubmitEarly={vi.fn()}
        onUseHint={vi.fn()}
      />
    </div>
  );
}

describe('ChessBoard & PieceTray', () => {
  it('renders 64 squares with equal 8x8 grid classes and respects white vs black orientation', () => {
    const { container, rerender } = render(<ChessBoard board={{}} orientation="w" />);
    const grid = screen.getByRole('grid', { name: 'Chess board' });
    expect(grid.className).toContain('grid-cols-8');
    expect(grid.className).toContain('grid-rows-8');
    let squares = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-square]')).map(
      (el) => el.dataset.square,
    );
    expect(squares).toHaveLength(64);
    expect(squares[0]).toBe('a8');
    expect(squares[63]).toBe('h1');

    rerender(<ChessBoard board={{}} orientation="b" />);
    squares = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-square]')).map(
      (el) => el.dataset.square,
    );
    expect(squares[0]).toBe('h1');
    expect(squares[63]).toBe('a8');
  });

  it('supports sticky piece placement, toggle-off, right-click remove, undo, and clear all', () => {
    const { container } = render(<RecallHarness />);

    fireEvent.click(screen.getByRole('button', { name: 'White Pawn' }));
    const e4 = container.querySelector('[data-square="e4"]')!;
    const d4 = container.querySelector('[data-square="d4"]')!;

    // Sticky: place on e4 and d4 without re-selecting
    fireEvent.click(e4);
    fireEvent.click(d4);
    expect(e4.getAttribute('aria-label')).toContain('White Pawn');
    expect(d4.getAttribute('aria-label')).toContain('White Pawn');

    // Clicking same piece again removes it
    fireEvent.click(e4);
    expect(e4.getAttribute('aria-label')).toContain('empty');

    // Right-click removes d4
    fireEvent.contextMenu(d4);
    expect(d4.getAttribute('aria-label')).toContain('empty');

    // Undo restores d4
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(d4.getAttribute('aria-label')).toContain('White Pawn');

    // Clear All empties the board
    fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
    expect(d4.getAttribute('aria-label')).toContain('empty');
  });

  it('supports drag-and-drop placement from tray and moving pieces between squares', () => {
    const { container } = render(<RecallHarness />);
    const store = new Map<string, string>();
    const dataTransfer = {
      setData: (type: string, val: string) => store.set(type, val),
      getData: (type: string) => store.get(type) ?? '',
      effectAllowed: 'all',
    };

    const trayKnight = screen.getByRole('button', { name: 'White Knight' });
    const g1 = container.querySelector('[data-square="g1"]')!;
    const f3 = container.querySelector('[data-square="f3"]')!;

    fireEvent.dragStart(trayKnight, { dataTransfer });
    fireEvent.drop(g1, { dataTransfer });
    expect(g1.getAttribute('aria-label')).toContain('White Knight');

    const placedPiece = g1.querySelector('[draggable="true"]')!;
    fireEvent.dragStart(placedPiece, { dataTransfer });
    fireEvent.drop(f3, { dataTransfer });
    expect(g1.getAttribute('aria-label')).toContain('empty');
    expect(f3.getAttribute('aria-label')).toContain('White Knight');
  });

  it('renders Reveal diff statuses and 3-option Hint controls with Piece Hint highlight', () => {
    const evaluation = evaluateRecall({
      targetBoard: { e4: 'wP', e5: 'bP', g1: 'wN' },
      userBoard: { e4: 'wP', e5: 'bQ', a1: 'wR' },
      hintsUsed: [],
      remainingSeconds: 10,
      isAutoSubmit: false,
      multiplier: 1,
    });

    const onUseHint = vi.fn();
    const { container } = render(
      <div>
        <ChessBoard
          board={{ e4: 'wP', e5: 'bQ', a1: 'wR' }}
          diffs={evaluation.diffs}
          hintedSquares={['g1']}
          pulsingSquares={['g1']}
        />
        <PieceTray
          selectedPiece={null}
          pulsingPieceHint="wN"
          placedCount={3}
          canUndo
          hintsRemaining={1}
          hintsAllowed={3}
          squareHintCount={2}
          canUseSquareHint
          canUsePieceHint
          canUseBothHint
          onSelectPiece={vi.fn()}
          onUndo={vi.fn()}
          onClearAll={vi.fn()}
          onSubmitEarly={vi.fn()}
          onUseHint={onUseHint}
        />
      </div>,
    );

    expect(container.querySelector('[data-square="e4"]')?.getAttribute('data-diff')).toBe('exact');
    expect(container.querySelector('[data-square="e5"]')?.getAttribute('data-diff')).toBe(
      'wrong_piece',
    );
    expect(container.querySelector('[data-square="a1"]')?.getAttribute('data-diff')).toBe('extra');
    expect(container.querySelector('[data-square="g1"]')?.getAttribute('data-diff')).toBe('missed');
    expect(container.querySelector('[data-square="g1"]')?.getAttribute('data-hinted')).toBe('true');

    const hintedTrayBtn = container.querySelector('[data-piece="wN"]');
    expect(hintedTrayBtn?.getAttribute('data-piece-hint')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Square Hint/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Piece Hint/i }));
    fireEvent.click(screen.getByRole('button', { name: /Piece \+ Square/i }));
    expect(onUseHint.mock.calls).toEqual([['square'], ['piece'], ['both']]);
  });

  it('disables hint buttons when hintsRemaining is 0', () => {
    render(
      <PieceTray
        selectedPiece={null}
        placedCount={0}
        canUndo={false}
        hintsRemaining={0}
        hintsAllowed={2}
        squareHintCount={3}
        canUseSquareHint
        canUsePieceHint
        canUseBothHint
        onSelectPiece={vi.fn()}
        onUndo={vi.fn()}
        onClearAll={vi.fn()}
        onSubmitEarly={vi.fn()}
        onUseHint={vi.fn()}
      />,
    );

    expect((screen.getByRole('button', { name: /Square Hint/i }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByRole('button', { name: /^Piece Hint/i }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByRole('button', { name: /Piece \+ Square/i }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });
});
