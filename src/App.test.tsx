import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PositionsPayload } from './types/game';
import App from './App';

const MOCK_PAYLOAD: PositionsPayload = {
  version: 1,
  generatedAt: '2026-12-02T00:00:00Z',
  source: 'test',
  gamesScanned: 5,
  countsByBucket: {
    beginner: 1,
    easy: 1,
    medium: 1,
    hard: 1,
    master: 1,
  },
  positions: [
    {
      id: 'beg-1',
      bucket: 'beginner',
      pieceCount: 5,
      fen: '8/8/2B5/4p1K1/3k1r2/8/8/8 w - - 2 57',
      sideToMove: 'w',
      moveNumber: 57,
      lastMove: { from: 'e4', to: 'f4', san: 'Rf4' },
      movesBefore: ['d4', 'd5', 'Rf4'],
      movesAfter: ['Bb7'],
      meta: {
        white: 'AlphaPlayer',
        black: 'BetaPlayer',
        whiteElo: '2352',
        blackElo: '2396',
        event: 'Rated Blitz game',
        date: '2026.10.01',
        opening: 'D05: Colle System',
        result: '0-1',
        timeControl: '180+0',
      },
    },
    {
      id: 'easy-1',
      bucket: 'easy',
      pieceCount: 9,
      fen: '4k3/pp3ppp/8/8/8/8/PP3PPP/4K3 b - - 0 25',
      sideToMove: 'b',
      moveNumber: 25,
      lastMove: null,
      movesBefore: ['e4', 'e5'],
      movesAfter: [],
      meta: {
        white: 'EasyW',
        black: 'EasyB',
        whiteElo: '2000',
        blackElo: '2010',
        event: 'Rated Rapid game',
        date: '2026.10.02',
        opening: 'C20: King Pawn',
        result: '1/2-1/2',
        timeControl: '600+0',
      },
    },
  ],
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify(MOCK_PAYLOAD), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ),
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function flushInitialFetch() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('App end-to-end game flow', () => {
  it('completes Ready -> Memorize -> Recall (with hints & placement) -> Reveal -> Streak update', async () => {
    const { container } = render(<App />);
    await flushInitialFetch();

    // Opening screen shows Beginner card and hides game metadata
    const beginnerCard = screen.getByRole('button', { name: /Beginner/i });
    expect(screen.queryByTestId('original-game-details')).toBeNull();

    fireEvent.click(beginnerCard);
    expect(screen.getByText(/5 pieces on the board/i)).toBeTruthy();

    // Start Memorize -> still hides game details
    fireEvent.click(screen.getByRole('button', { name: /Start Memorizing/i }));
    expect(screen.getByTestId('memorize-countdown')).toBeTruthy();
    expect(screen.queryByTestId('original-game-details')).toBeNull();

    // Advance past max memorize duration (30s) -> transitions to Recall
    await act(async () => {
      vi.advanceTimersByTime(31_000);
    });
    expect(screen.getByTestId('recall-countdown')).toBeTruthy();

    // Place 4 out of 5 pieces manually (80% accuracy) + 1 Piece Hint to test tray glow
    fireEvent.click(screen.getByRole('button', { name: /^Piece Hint/i }));
    expect(container.querySelectorAll('[data-piece-hint="true"]').length).toBe(1);

    fireEvent.click(screen.getByRole('button', { name: 'White Bishop' }));
    fireEvent.click(container.querySelector('[data-square="c6"]')!);

    fireEvent.click(screen.getByRole('button', { name: 'Black Pawn' }));
    fireEvent.click(container.querySelector('[data-square="e5"]')!);

    fireEvent.click(screen.getByRole('button', { name: 'White King' }));
    fireEvent.click(container.querySelector('[data-square="g5"]')!);

    fireEvent.click(screen.getByRole('button', { name: 'Black King' }));
    fireEvent.click(container.querySelector('[data-square="d4"]')!);

    // Submit early -> Reveal shows score, streak +1, 3-way view toggles, and Original Game Details
    fireEvent.click(screen.getByRole('button', { name: 'Submit Early' }));
    expect(screen.getByTestId('original-game-details').textContent).toContain('AlphaPlayer');
    expect(screen.getByTestId('original-game-details').textContent).toContain('D05: Colle System');
    expect(screen.getByTestId('streak-banner').textContent).toContain('Beginner Streak: 1');

    // Verify 3-way board toggle: Diff View -> Your Board -> Actual Board
    expect(container.querySelector('[data-square="f4"]')?.getAttribute('data-diff')).toBe('missed');
    fireEvent.click(screen.getByRole('button', { name: 'Your Board' }));
    expect(container.querySelector('[data-square="f4"]')?.getAttribute('data-diff')).toBeNull();
    expect(container.querySelector('[data-square="f4"]')?.getAttribute('aria-label')).toContain('empty');

    fireEvent.click(screen.getByRole('button', { name: 'Actual Board' }));
    expect(container.querySelector('[data-square="f4"]')?.getAttribute('aria-label')).toContain('Black Rook');
    expect(screen.getByText(/Last move highlighted \(Rf4: e4 → f4\)/i)).toBeTruthy();

    // Return to level picker via RevealPanel Change Level button -> Beginner card reflects saved Streak: 1
    const changeLevelButtons = screen.getAllByRole('button', { name: 'Change Level' });
    expect(changeLevelButtons).toHaveLength(2);
    fireEvent.click(changeLevelButtons[1]);
    expect(screen.getByRole('button', { name: /Beginner/i }).textContent).toContain('Streak: 1');
  });

  it('auto-submits when Recall timer expires and resets streak for that level', async () => {
    const { container } = render(<App />);
    await flushInitialFetch();

    // First earn a Beginner streak of 1
    fireEvent.click(screen.getByRole('button', { name: /Beginner/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Memorizing/i }));
    await act(async () => {
      vi.advanceTimersByTime(31_000);
    });

    fireEvent.click(screen.getByRole('button', { name: 'White Bishop' }));
    fireEvent.click(container.querySelector('[data-square="c6"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Black Pawn' }));
    fireEvent.click(container.querySelector('[data-square="e5"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'White King' }));
    fireEvent.click(container.querySelector('[data-square="g5"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Black King' }));
    fireEvent.click(container.querySelector('[data-square="d4"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Submit Early' }));
    expect(screen.getByTestId('streak-banner').textContent).toContain('Beginner Streak: 1');

    // Start Next Position and let Recall timer expire (120s)
    fireEvent.click(screen.getByRole('button', { name: 'Next Position' }));
    fireEvent.click(screen.getByRole('button', { name: /Start Memorizing/i }));
    await act(async () => {
      vi.advanceTimersByTime(31_000);
    });
    await act(async () => {
      vi.advanceTimersByTime(121_000);
    });

    expect(screen.getByTestId('streak-banner').textContent).toContain('Time expired');
    expect(screen.getByTestId('streak-banner').textContent).toContain('streak reset to 0');
  });

  it('supports Square Hint, Piece + Square hint, and waives Perfect bonus when hints are used', async () => {
    const { container } = render(<App />);
    await flushInitialFetch();

    fireEvent.click(screen.getByRole('button', { name: /Beginner/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Memorizing/i }));
    await act(async () => {
      vi.advanceTimersByTime(31_000);
    });

    // Use Square Hint (reveals 3 occupied target squares on Beginner)
    fireEvent.click(screen.getByRole('button', { name: /Square Hint/i }));
    expect(container.querySelectorAll('[data-hinted="true"]').length).toBe(3);

    // Place 4 pieces manually, then use Piece + Square hint for the 5th piece
    fireEvent.click(screen.getByRole('button', { name: 'White Bishop' }));
    fireEvent.click(container.querySelector('[data-square="c6"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Black Pawn' }));
    fireEvent.click(container.querySelector('[data-square="e5"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'White King' }));
    fireEvent.click(container.querySelector('[data-square="g5"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Black King' }));
    fireEvent.click(container.querySelector('[data-square="d4"]')!);

    fireEvent.click(screen.getByRole('button', { name: /Piece \+ Square/i }));
    expect(container.querySelector('[data-square="f4"]')?.getAttribute('aria-label')).toContain(
      'Black Rook',
    );
    expect(screen.getByText('0 / 2 left')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Submit Early' }));
    expect(screen.getByText('Waived (hint)')).toBeTruthy();
  });

  it('keeps streaks independent per level, respects Side to move orientation, and retries failed loads', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(new Response('Server Error', { status: 500 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify(MOCK_PAYLOAD), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        ),
    );

    const { container } = render(<App />);
    await flushInitialFetch();

    expect(screen.getByText(/Could not load positions/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await flushInitialFetch();

    // Earn a Beginner streak of 1
    fireEvent.click(screen.getByRole('button', { name: /Beginner/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Memorizing/i }));
    await act(async () => {
      vi.advanceTimersByTime(31_000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'White Bishop' }));
    fireEvent.click(container.querySelector('[data-square="c6"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Black Pawn' }));
    fireEvent.click(container.querySelector('[data-square="e5"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'White King' }));
    fireEvent.click(container.querySelector('[data-square="g5"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Black King' }));
    fireEvent.click(container.querySelector('[data-square="d4"]')!);
    fireEvent.click(screen.getByRole('button', { name: 'Submit Early' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Change Level' })[0]);

    // Switch to Side to move orientation and play Easy (Black to move -> h1 is first square)
    fireEvent.click(screen.getByRole('button', { name: 'Side to move' }));
    fireEvent.click(screen.getByRole('button', { name: /Easy/i }));
    expect(screen.getByText(/Black bottom/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Start Memorizing/i }));

    const squares = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-square]')).map(
      (el) => el.dataset.square,
    );
    expect(squares[0]).toBe('h1');

    // Let Easy memorize finish, then submit 0 pieces -> Easy streak stays 0, Beginner streak remains 1
    await act(async () => {
      vi.advanceTimersByTime(21_000);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Early' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Change Level' })[1]);

    expect(screen.getByRole('button', { name: /Beginner/i }).textContent).toContain('Streak: 1');
    expect(screen.getByRole('button', { name: /Easy/i }).textContent).toContain('Streak: 0');
  });
});
