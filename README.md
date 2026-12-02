# Recall — Chess Memory Trainer

An offline-ready web app that trains whole-board chess vision and spatial memory using real positions from real games.

You study a position on a full 8×8 board for a few seconds, the board clears, and you rebuild it from memory. Afterward, you review an itemized diff, check your streak, and inspect the original game metadata and moves.

No account, no backend database, and works offline as an installable PWA after first HTTPS visit.

---

## What makes it different

Most chess puzzles ask you to find the best move. **Recall** asks you to remember the *entire board*:

- **Whole-board vision** — notice pawn structure, king placement, and quiet pieces alike
- **Pattern recognition** — internalize realistic middlegame and endgame piece coordination
- **Recall under pressure** — rolled memorize timers and a live recall countdown

---

## How to play

### 1. Choose a difficulty & orientation

Pick one of 5 preset levels (**Beginner** through **Master**) and choose your preferred board orientation (**White bottom** or **Side to move**).

### 2. Ready gate & Memorize

- The **Ready** screen shows the piece count, side to move, orientation, and the rolled memorize duration before any clock starts. Press **Start Memorizing** (or `Space` / `Enter`).
- The full 8×8 SVG board appears immediately with a drift-free countdown bar, then clears automatically when memorize time reaches `0.0s`.

### 3. Recall

Rebuild the position on the blank 8×8 board:

- **Sticky tap placement:** Select a piece in the tray and tap one or more squares to place it
- **Drag and drop:** Drag pieces directly from the tray onto squares, or drag placed pieces between squares
- **Remove pieces:** Tap the same selected piece on a square again, tap any placed piece when no tray piece is selected, or right-click a square
- **Toolbar controls:** **Undo**, **Clear All**, and **Submit Early**
- **Auto-submit:** If the recall timer reaches `0:00`, your current board is submitted automatically

### 4. Reveal & Original Game Details

Toggle between **Diff View**, **Your Board**, and **Actual Board** (with the last move highlighted):

- **Green (`✓`)** — exact piece on exact square
- **Amber (`~`)** — right square, wrong piece
- **Red (`×`)** — extra piece placed on an empty square
- **Ghost (`?`)** — missed piece you forgot

Below the score breakdown, the **Original Game Details** card reveals the players, Elo ratings, event, date, opening, time control, result, move number, side to move, and the move list leading up to the position with the last move highlighted.

---

## Difficulty levels

Every level uses a full 8×8 board; difficulty scales by piece count, rolled memorize time, recall countdown, hint budget, and score multiplier:

| Level | Pieces | Memorize Time | Recall Time | Hints Allowed | Squares / Square Hint | Multiplier |
| --- | --- | --- | --- | --- | --- | --- |
| **Beginner** | 5–8 | 20–30s | 120s | 2 | 3 | `1x` |
| **Easy** | 9–12 | 12–20s | 90s | 3 | 3 | `1.5x` |
| **Medium** | 13–17 | 7–12s | 75s | 3 | 2 | `2x` |
| **Hard** | 18–22 | 4–7s | 60s | 3 | 1 | `3x` |
| **Master** | 23–28 | 3–5s | 45s | 2 | 1 | `5x` |

---

## Hints (3 options)

Hints assist recall without giving away the entire board at once:

- **Square Hint (`-15` pts):** Glows the next `N` unhinted occupied target squares (`3` on Beginner/Easy, `2` on Medium, `1` on Hard/Master) without naming which piece belongs there. Clicking again reveals the next `N` squares.
- **Piece Hint (`-15` pts):** Glows a missing target piece in the side tray (prioritizing currently square-hinted squares when present).
- **Piece + Square (`-25` pts):** Reveals and places 1 missing piece directly onto its exact target square.

Using any hint deducts its point cost from your raw score and waives the unassisted `+50` Perfect Board bonus.

---

## Scoring & streaks

- **`+10`** for each exact piece on the exact square
- **`+3`** for each right square with the wrong piece
- **`-2`** for each extra wrong piece
- **`+50`** unassisted Perfect Board bonus (100% exact, 0 extras, 0 hints used)
- **Time bonus:** `accuracy >= 0.5 ? Math.round(remainingSec * 0.5 * accuracy) : 0` (manual early submit only)
- **Final Score:** `Math.max(0, Math.round(raw * multiplier))`

Streaks and stats are stored locally per difficulty level in `localStorage` (`recall.stats.v1`). A level's streak increments only when you **submit manually before `0:00` with ≥ 80% accuracy**; timeout auto-submit or `< 80%` accuracy resets that level's streak to `0` while keeping other levels intact.

---

## Training dataset

Positions are extracted offline by [scripts/generate_positions.py](scripts/generate_positions.py) from the CC0 [Lichess Open Database](https://database.lichess.org) (`1800+` Elo standard games) into [public/positions.json](public/positions.json):

- `150` verified positions (`30` per difficulty bucket)
- Legal non-game-over positions sampled at most once per game
- Stores FEN, `sideToMove`, `moveNumber`, `lastMove`, `movesBefore`, `movesAfter`, and game metadata

---

## Tech stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`)
- **Board & Pieces:** 8×8 CSS Grid (`a–h` / `1–8` coordinates) + inline SVG chess pieces
- **Offline PWA:** `vite-plugin-pwa` (Workbox service worker caching app shell + `positions.json`)
- **Testing:** Vitest + React Testing Library (`jsdom`)
- **Hosting:** Cloudflare Workers Static Assets (`@cloudflare/vite-plugin` + `wrangler.jsonc`)

---

## Local development

```bash
npm install
npm run dev
```

Run checks and production preview:

```bash
npm test          # Vitest unit + integration tests
npm run typecheck # TypeScript type check
npm run build     # Type check + production bundle + PWA service worker
npm run preview   # Preview built app locally
```

To regenerate or validate `public/positions.json` from a local `.pgn` or `.pgn.zst` archive:

```bash
python -m venv .venv
.venv/Scripts/pip install -r scripts/requirements.txt
.venv/Scripts/python scripts/generate_positions.py --validate public/positions.json
```

---

## Project structure

```text
├── index.html
├── package.json
├── public/
│   ├── apple-touch-icon.png
│   ├── favicon.svg
│   ├── positions.json
│   ├── pwa-192x192.png
│   └── pwa-512x512.png
├── scripts/
│   ├── generate_positions.py
│   └── requirements.txt
├── src/
│   ├── App.tsx
│   ├── App.test.tsx
│   ├── components/
│   │   ├── ChessBoard.tsx
│   │   ├── ChessPieceSvg.tsx
│   │   ├── DifficultyPicker.tsx
│   │   ├── GameStage.tsx
│   │   ├── Header.tsx
│   │   ├── PieceTray.tsx
│   │   ├── RevealPanel.tsx
│   │   └── __tests__/BoardAndTray.test.tsx
│   ├── config/difficulties.ts
│   ├── hooks/
│   │   ├── usePositions.ts
│   │   └── useRoundTimer.ts
│   ├── lib/
│   │   ├── fen.ts
│   │   ├── hints.ts
│   │   ├── scoring.ts
│   │   ├── storage.ts
│   │   └── __tests__/
│   └── types/game.ts
├── vite.config.ts
├── vitest.config.ts
└── wrangler.jsonc
```

---

## Roadmap

**v1 — Complete**

- [x] 5 difficulty presets on a full 8×8 board with inline SVG pieces
- [x] Drift-free Memorize & Recall countdowns + auto-submit on timeout
- [x] Sticky tap placement, drag-and-drop, Undo, Clear All, Submit Early
- [x] 3-option Hint system (`Square Hint`, `Piece Hint`, `Piece + Square`)
- [x] 3-way Reveal board (`Diff View`, `Your Board`, `Actual Board`) + Original Game Details
- [x] 150 real CC0 Lichess positions + per-level `localStorage` stats & streaks
- [x] Offline PWA caching & Cloudflare Workers Static Assets deployment

**Planned (Phase 1.5 / Phase 2)**

- [ ] Play From Here vs lightweight engine (`chess.js`) & Play Original Line replay
- [ ] Custom difficulty sliders, saved presets, and user PGN upload
- [ ] Stockfish WASM evaluation & spaced repetition scheduling
