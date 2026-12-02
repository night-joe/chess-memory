# Recall — Chess Memory Trainer

A local, offline webapp that trains board vision and memory.

You see a real position from a real game for a few seconds. The board disappears. You rebuild it from memory. Then you see how close you were, what game it came from, and — soon — you can keep playing that position against an engine.

No login. No server. No internet needed after first load. Just open the app and play.

\---

## What makes it different

Most chess puzzles ask you to find the best move. This one asks you to *remember the whole board*.

That trains a skill that puzzles don't:

* Board vision — where every piece actually is
* Pattern memory — typical pawn structures, piece placement
* Focus under time pressure — memorize fast, recall fast

A round takes 60 to 90 seconds. It is built for short sessions.

\---

## How to play

### 1\. Choose a difficulty

Pick one of 5 levels. Each level fixes 3 things: how many pieces, how long you get to memorize, and how long you get to recall.

### 2\. Memorize

A full 8x8 board appears. A countdown bar shows how much time is left. Look at the whole position — pawn structure, king safety, where the pieces are, not just one side.

The board hides automatically when time runs out.

### 3\. Recall

The board is blank. Rebuild it:

* Click a piece in the tray, then click a square to place it
* Click a placed piece to select it, then Clear to remove it
* Use **Clear All** to start over
* Use **Hint** to reveal that a square is occupied, without showing which piece it is
* Click **Submit Early** if you are done, for a time bonus
* If the recall timer hits 0, your current board is auto-submitted

### 4\. Reveal

You see a diff board:

* **Green** — exact piece on exact square
* **Yellow** — right square, wrong piece
* **Red** — extra / wrong piece
* **Grey outline** — missed piece you forgot

You also see your score breakdown and the original game details.

### 5\. Next

Play the next position on the same difficulty, or change difficulty.

\---

## Difficulty levels

Difficulty is set by **piece count + memorize time + recall countdown**. Each round rolls a random value inside the range, so you cannot get comfortable with one exact timing.

Full board is always 8x8. Beginner is easier because there are fewer pieces on the full board, not because the board is smaller. 5 pieces on a full board is better training than 6 pieces on a half board — you still learn the whole board, coordinates, and empty space.

|Level|Pieces|Memorize time|Recall countdown|Hints|Score multiplier|
|-|-|-|-|-|-|
|Beginner|5 to 8|20 to 30 sec|120 sec|5|1x|
|Easy|9 to 12|12 to 20 sec|90 sec|4|1.5x|
|Medium|13 to 17|7 to 12 sec|75 sec|3|2x|
|Hard|18 to 22|3 to 7 sec|60 sec|2|3x|
|Master|23 to 28|1 to 5 sec|45 sec|1|5x|
|Custom|Coming in Phase 2|Your choice|Your choice|Your choice|Your choice|

Example: Hard gives you 20 to 22 pieces, 1 to 5 seconds to memorize in Master, 3 to 7 in Hard, and under 1 minute to rebuild.

\---

## Hints

Hints help without spoiling.

* **Occupancy Hint:** Highlights 3 random squares that *do* have a piece, but does not tell you which piece. You still have to remember what was there.
* **Color Hint (planned):** Pick a square, it tells you if the piece there was White or Black.
* **Peek Again (planned):** See the real board again for 2 seconds, with a big score penalty.

Each hint costs 15 points and uses 1 hint from your level allowance.

\---

## Scoring

Only pieces count. Empty squares do not give points, otherwise you could place nothing and still score high on a 5-piece board.

* **+10** for exact piece on exact square
* **+3** for right square, wrong piece — you remembered something was there
* **-2** for each wrongly placed piece
* **+50** perfect board bonus
* **Time bonus:** Remaining recall seconds x 0.5, only if you submit early
* **Hint penalty:** -15 per hint used
* **Total x Multiplier** = Final Score

Example:
Beginner perfect: (5 x 10 + 50) x 1 = 100
Master perfect with 25 pieces: (25 x 10 + 50) x 5 = 1500

Best score, streak, and total rounds are saved in `localStorage` on your device.

\---

## Original game details

After Reveal, you see the story behind the position:

* White vs Black, with Elos
* Event, date, opening name, result
* Time control, move number, side to move, last move
* Full move list up to the position, with last move highlighted

This is shown *after* reveal, not before, so the opening name does not give away the structure.

\---

## Positions — where they come from

### MVP (current)

The app ships with a training pool of 150 positions, 30 per bucket:

* 5 to 8 pieces — mostly endgames
* 9 to 12 pieces — late middlegame to endgame
* 13 to 17 pieces — middlegame
* 18 to 22 pieces — early middlegame
* 23 to 28 pieces — opening to early middlegame

Positions are stored in `positions.json` as FEN + metadata. The webapp only loads that JSON, so it works fully offline and loads instantly.

### Target (real data)

Target data source is the **Lichess Open Database** (database.lichess.org, CC0). Pipeline:

1. Download one filtered PGN file, for example elite games 2200+ Elo
2. Run an offline Python script with `python-chess` to pick positions
3. Filter: skip checkmate / stalemate / only-kings, filter by piece count bucket
4. Export to `positions.json` with FEN + game metadata
5. Webapp loads the JSON, no PGN parsing at runtime

That way every position is a legal position from a real game, not a random placement.

\---

## Play From Here vs Engine — Planned (Phase 1.5)

After you solve a position, you can keep playing it.

Two choices after Reveal:

* **Play Original Line:** Replay the moves that actually happened after this position
* **Play Your Line vs Engine:** Start a fresh game from this exact position. You play, engine replies. Original moves are ignored. You are branching off from history.

### How it will work

* **Rules:** `chess.js` for legal moves, check, checkmate, stalemate, castling, en passant, promotion, draw detection
* **Engine — Lightweight first:** Simple minimax, depth 2 to 3, plays around 1000 to 1400 Elo. Instant, tiny, fully offline
* **Engine — Full later:** Stockfish WASM in a Web Worker, with Elo limiter 800 to 2600. Stronger, about 20 to 30 MB, 1 sec to load first time
* **Choose color:** Play as side to move, White, Black, or Random
* **Engine strength:** Easy 900, Medium 1400, Hard 1900, Stockfish Full
* **Board controls:** Legal move dots, promotion picker (Q/R/B/N), Undo, Flip, Resign, Back to trainer
* **Status:** Turn indicator, last move arrow, check indicator, move list continuing from original move number, result on checkmate / stalemate / draw / resign
* **Optional:** Eval bar toggle, Hint button that asks engine for best move

Engine mode does not affect your memory score. It is a separate bonus mode for learning.

Bonus: Once legal moves exist, 2-player on same device works for free — pass and play on one board.

### What needs to be fixed for engine mode

Engine positions must be legal. Training pool positions need validation: kings not adjacent, not both in check, castling set to none. Real PGN positions solve this automatically because they are legal by definition.

\---

## Custom Mode — Planned (Phase 2)

Sliders for everything:

* Piece min / max
* Memorize min / max
* Recall time
* Hint count
* Save your favorite preset, for example My Hard

Also planned: Upload your own PGN to generate positions from your own games.

\---

## Tech stack

* **Frontend:** Single-page React app, no backend
* **Board:** CSS grid 8x8, Unicode chess glyphs, coordinates a-h / 1-8
* **Logic:** `chess.js` for rules (planned for engine mode), custom logic for memory scoring
* **Engine (planned):** Lightweight minimax, then Stockfish WASM
* **Storage:** `positions.json` for positions, `localStorage` for best score / streak / settings
* **Run:** Static files, works with any simple HTTP server or by opening the HTML file

No database, no login, no tracking.

\---

## Run locally

### Option 1 — Quick

```bash
# In the project folder
python -m http.server 8000
# Open http://localhost:8000 in browser
```

### Option 2 — Double-click

Open the built HTML file directly in your browser. Positions are bundled, so it works offline.

### Option 3 — VS Code

Use Live Server extension, open the project folder.

\---

## Project structure

```
/
├── index.html                  # App entry, built webapp
├── positions.json              # 150 training positions, 30 per bucket
├── README.md                   # This file
└── (future)
    ├── src/
    │   ├── board.js            # Board rendering
    │   ├── game.js             # Memory game logic + scoring
    │   ├── engine.js           # chess.js + engine wrapper
    │   └── positions.js        # Loader for positions.json
    └── scripts/
        └── generate\_positions.py  # PGN -> positions.json generator
```

\---

## Roadmap

**MVP — Done**

* \[x] 5 difficulty presets, full board always
* \[x] Memorize + Recall countdowns, auto-hide / auto-submit
* \[x] Piece tray, tap to place, clear, submit early
* \[x] Occupancy hint
* \[x] Diff board + scoring with multiplier
* \[x] Original game details after reveal
* \[x] 150 training positions, offline

**Phase 1.5 — Play vs Engine**

* \[ ] Play From Here vs Engine, lightweight engine
* \[ ] Play Original Line replay
* \[ ] Legal moves, promotion, undo, resign, flip
* \[ ] Swap training pool for real Lichess PGN positions

**Phase 2 — Custom + Full Engine**

* \[ ] Custom mode sliders + saved presets
* \[ ] Stockfish WASM with Elo limiter + eval bar
* \[ ] Upload your own PGN
* \[ ] 2-player same device
* \[ ] Spaced repetition — positions you fail come back sooner
* \[ ] Blitz mode — 5 positions in a row

\---

## Design notes

* Keep UI minimal and aesthetic. 5 difficulty cards, not 120 cards.
* No sidebar. Header + main area only.
* Full board always. Difficulty comes from piece count, not board size.
* Fast is a feature. Memorize board must render instantly, especially for 1-second rounds.
* Score should be readable at a glance. Diff colors teach faster than numbers alone.

\---

## License / Data

* Code: For personal / local use
* Training positions: Generated training pool for MVP
* Target data: Lichess Open Database, CC0 — https://database.lichess.org
* Libraries planned: `chess.js` (MIT), Stockfish (GPLv3)

\---

