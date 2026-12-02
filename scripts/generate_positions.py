#!/usr/bin/env python3
"""
Extract real chess positions from PGN / .pgn.zst files or HTTP streams into positions.json,
and validate generated datasets.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
import random
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator, Optional, TextIO

import chess
import chess.pgn

try:
    from compression import zstd as _stdlib_zstd
except ImportError:  # Python < 3.14 fallback
    _stdlib_zstd = None
    import zstandard as _thirdparty_zstd
else:
    _thirdparty_zstd = None

BUCKETS: list[tuple[str, int, int]] = [
    ("beginner", 5, 8),
    ("easy", 9, 12),
    ("medium", 13, 17),
    ("hard", 18, 22),
    ("master", 23, 28),
]
BUCKET_RANGES: dict[str, tuple[int, int]] = {name: (lo, hi) for name, lo, hi in BUCKETS}
DEFAULT_LICHESS_LIST_URL = "https://database.lichess.org/standard/list.txt"


def bucket_for_count(piece_count: int) -> Optional[str]:
    for name, lo, hi in BUCKETS:
        if lo <= piece_count <= hi:
            return name
    return None


def stable_id(fen: str) -> str:
    return hashlib.sha256(fen.encode("utf-8")).hexdigest()[:12]


def clean_header(headers: chess.pgn.Headers, *keys: str, default: Optional[str] = None) -> Optional[str]:
    for key in keys:
        val = headers.get(key)
        if val and val.strip() and val.strip() != "?":
            return val.strip()
    return default


def parse_elo(val: Optional[str]) -> Optional[int]:
    if not val:
        return None
    try:
        return int(val)
    except ValueError:
        return None


def open_zst_text_stream(binary_stream: Any) -> Iterator[TextIO]:
    if _stdlib_zstd is not None:
        with _stdlib_zstd.ZstdFile(binary_stream, mode="rb") as zf:
            with io.TextIOWrapper(zf, encoding="utf-8", errors="replace") as text_stream:
                yield text_stream
    else:
        assert _thirdparty_zstd is not None
        dctx = _thirdparty_zstd.ZstdDecompressor()
        with dctx.stream_reader(binary_stream) as reader:
            with io.TextIOWrapper(reader, encoding="utf-8", errors="replace") as text_stream:
                yield text_stream


def open_pgn_stream(source: str) -> Iterator[TextIO]:
    """Yield a text stream from a local path or HTTP(S) URL (.pgn or .pgn.zst)."""
    is_url = source.startswith("http://") or source.startswith("https://")
    is_zst = source.lower().endswith(".zst")

    if is_url:
        req = urllib.request.Request(source, headers={"User-Agent": "chess-memory-extractor/1.0"})
        resp = urllib.request.urlopen(req, timeout=30)
        try:
            if is_zst:
                yield from open_zst_text_stream(resp)
            else:
                with io.TextIOWrapper(resp, encoding="utf-8", errors="replace") as text_stream:
                    yield text_stream
        finally:
            resp.close()
    else:
        path = Path(source)
        if not path.exists():
            raise FileNotFoundError(f"Input PGN not found: {source}")
        if is_zst:
            with path.open("rb") as fh:
                yield from open_zst_text_stream(fh)
        else:
            with path.open("r", encoding="utf-8", errors="replace") as text_stream:
                yield text_stream


def resolve_lichess_url(prefer_latest: bool = False) -> str:
    req = urllib.request.Request(DEFAULT_LICHESS_LIST_URL, headers={"User-Agent": "chess-memory-extractor/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        lines = [line.strip() for line in resp.read().decode("utf-8").splitlines() if line.strip().endswith(".pgn.zst")]
    if not lines:
        raise RuntimeError("No PGN archives found at Lichess list.txt")
    # list.txt is ordered newest first; newest files include Opening/UTCDate headers reliably
    return lines[0] if prefer_latest else lines[0]


def sample_position_from_game(
    game: chess.pgn.Game,
    needed_buckets: dict[str, int],
    seen_boards: set[str],
    min_elo: int,
    rng: random.Random,
) -> Optional[dict[str, Any]]:
    variant = game.headers.get("Variant", "Standard")
    if variant not in ("", "Standard"):
        return None

    white_elo_str = clean_header(game.headers, "WhiteElo")
    black_elo_str = clean_header(game.headers, "BlackElo")
    if min_elo > 0:
        w_elo = parse_elo(white_elo_str)
        b_elo = parse_elo(black_elo_str)
        if w_elo is None or b_elo is None or min(w_elo, b_elo) < min_elo:
            return None

    board = game.board()
    if board.fen() != chess.STARTING_FEN:
        # Only standard start positions so movesBefore replays cleanly from move 1
        return None

    all_sans: list[str] = []
    candidates: list[dict[str, Any]] = []

    for ply_idx, move in enumerate(game.mainline_moves(), start=1):
        if not board.is_legal(move):
            break
        san = board.san(move)
        all_sans.append(san)
        board.push(move)

        if ply_idx < 8:
            continue
        if board.is_game_over(claim_draw=False):
            continue
        if board.king(chess.WHITE) is None or board.king(chess.BLACK) is None:
            continue

        piece_count = len(board.piece_map())
        bucket = bucket_for_count(piece_count)
        if bucket is None or needed_buckets.get(bucket, 0) <= 0:
            continue
        if bucket == "hard" and ply_idx < 10:
            continue

        fen = board.fen()
        board_key = fen.split(" ")[0]
        if board_key in seen_boards:
            continue

        candidates.append(
            {
                "ply_idx": ply_idx,
                "bucket": bucket,
                "pieceCount": piece_count,
                "fen": fen,
                "board_key": board_key,
                "sideToMove": "w" if board.turn == chess.WHITE else "b",
                "moveNumber": board.fullmove_number,
                "lastMove": {
                    "from": chess.square_name(move.from_square),
                    "to": chess.square_name(move.to_square),
                    "san": san,
                },
            }
        )

    if not candidates:
        return None

    # Prioritize whichever bucket currently needs the most positions (helps rare endgame buckets)
    max_need = max(needed_buckets[c["bucket"]] for c in candidates)
    priority_candidates = [c for c in candidates if needed_buckets[c["bucket"]] == max_need]
    chosen = rng.choice(priority_candidates)

    ply_idx = chosen["ply_idx"]
    opening = clean_header(game.headers, "Opening")
    eco = clean_header(game.headers, "ECO")
    if opening and eco and eco not in opening:
        opening_display = f"{eco}: {opening}"
    else:
        opening_display = opening or eco or "Unknown Opening"

    return {
        "id": stable_id(chosen["fen"]),
        "bucket": chosen["bucket"],
        "pieceCount": chosen["pieceCount"],
        "fen": chosen["fen"],
        "sideToMove": chosen["sideToMove"],
        "moveNumber": chosen["moveNumber"],
        "lastMove": chosen["lastMove"],
        "movesBefore": all_sans[:ply_idx],
        "movesAfter": all_sans[ply_idx:],
        "meta": {
            "white": clean_header(game.headers, "White", default="Unknown") or "Unknown",
            "black": clean_header(game.headers, "Black", default="Unknown") or "Unknown",
            "whiteElo": white_elo_str,
            "blackElo": black_elo_str,
            "event": clean_header(game.headers, "Event", default="Rated Game") or "Rated Game",
            "date": clean_header(game.headers, "UTCDate", "Date", default="Unknown") or "Unknown",
            "opening": opening_display,
            "result": clean_header(game.headers, "Result", default="*") or "*",
            "timeControl": clean_header(game.headers, "TimeControl", default="-") or "-",
        },
        "_board_key": chosen["board_key"],
    }


def extract_positions(
    source: str,
    per_bucket: int,
    min_elo: int,
    max_games: int,
    seed: int,
) -> dict[str, Any]:
    rng = random.Random(seed)
    needed: dict[str, int] = {name: per_bucket for name, _, _ in BUCKETS}
    collected: list[dict[str, Any]] = []
    seen_boards: set[str] = set()
    games_scanned = 0

    for text_stream in open_pgn_stream(source):
        while any(v > 0 for v in needed.values()) and games_scanned < max_games:
            game = chess.pgn.read_game(text_stream)
            if game is None:
                break
            games_scanned += 1
            if games_scanned % 500 == 0:
                print(f"  scanned {games_scanned} games, remaining needed: {needed}", flush=True)

            record = sample_position_from_game(game, needed, seen_boards, min_elo, rng)
            if record is None:
                continue

            board_key = record.pop("_board_key")
            seen_boards.add(board_key)
            needed[record["bucket"]] -= 1
            collected.append(record)

    counts_by_bucket = {
        name: sum(1 for item in collected if item["bucket"] == name) for name, _, _ in BUCKETS
    }
    bucket_order = {name: idx for idx, (name, _, _) in enumerate(BUCKETS)}
    collected.sort(key=lambda item: (bucket_order[item["bucket"]], item["pieceCount"], item["id"]))

    return {
        "version": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": source,
        "gamesScanned": games_scanned,
        "countsByBucket": counts_by_bucket,
        "positions": collected,
    }


def validate_positions_file(path: Path) -> list[str]:
    errors: list[str] = []
    if not path.exists():
        return [f"File does not exist: {path}"]

    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        return [f"Invalid JSON in {path}: {exc}"]

    if not isinstance(payload, dict) or not isinstance(payload.get("positions"), list):
        return ["Root JSON must be an object containing a 'positions' array."]

    positions = payload["positions"]
    if not positions:
        return ["'positions' array is empty."]

    seen_ids: set[str] = set()
    seen_fens: set[str] = set()
    counts: dict[str, int] = {name: 0 for name, _, _ in BUCKETS}

    for idx, item in enumerate(positions):
        prefix = f"positions[{idx}]"
        for field in ("id", "bucket", "pieceCount", "fen", "sideToMove", "moveNumber", "movesBefore", "movesAfter", "meta"):
            if field not in item:
                errors.append(f"{prefix}: missing required field '{field}'")
                continue

        pos_id = item.get("id")
        fen = item.get("fen")
        bucket = item.get("bucket")
        if pos_id in seen_ids:
            errors.append(f"{prefix}: duplicate id '{pos_id}'")
        seen_ids.add(pos_id)

        if fen in seen_fens:
            errors.append(f"{prefix}: duplicate fen '{fen}'")
        seen_fens.add(fen)

        if bucket not in BUCKET_RANGES:
            errors.append(f"{prefix}: unknown bucket '{bucket}'")
            continue

        try:
            board = chess.Board(fen)
        except Exception as exc:
            errors.append(f"{prefix}: invalid FEN ({exc})")
            continue

        if not board.is_valid():
            errors.append(f"{prefix}: illegal chess position for FEN '{fen}'")
        if board.is_game_over(claim_draw=False):
            errors.append(f"{prefix}: game-over position should be excluded")

        actual_pieces = len(board.piece_map())
        if actual_pieces != item.get("pieceCount"):
            errors.append(f"{prefix}: pieceCount={item.get('pieceCount')} != actual {actual_pieces}")

        lo, hi = BUCKET_RANGES[bucket]
        if not (lo <= actual_pieces <= hi):
            errors.append(f"{prefix}: actual piece count {actual_pieces} outside {bucket} range {lo}-{hi}")

        # Verify movesBefore reaches the exact board position
        replay = chess.Board()
        try:
            for san in item["movesBefore"]:
                replay.push_san(san)
            if replay.fen().split(" ")[:4] != fen.split(" ")[:4]:
                errors.append(f"{prefix}: movesBefore does not reach FEN")
            for san in item["movesAfter"]:
                replay.push_san(san)
        except Exception as exc:
            errors.append(f"{prefix}: invalid SAN replay ({exc})")

        meta = item.get("meta", {})
        for m_field in ("white", "black", "event", "date", "opening", "result", "timeControl"):
            if not meta.get(m_field):
                errors.append(f"{prefix}: missing meta.{m_field}")

        counts[bucket] += 1

    for name, _, _ in BUCKETS:
        if counts[name] == 0:
            errors.append(f"Bucket '{name}' has 0 positions")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate or validate Recall chess positions JSON.")
    parser.add_argument("--input", help="Path or URL to .pgn or .pgn.zst file.")
    parser.add_argument("--lichess-latest", action="store_true", help="Stream from latest Lichess CC0 monthly archive.")
    parser.add_argument("--output", default="public/positions.json", help="Output JSON file path.")
    parser.add_argument("--per-bucket", type=int, default=30, help="Target positions per difficulty bucket.")
    parser.add_argument("--min-elo", type=int, default=1800, help="Minimum rating for both players (0 to disable).")
    parser.add_argument("--max-games", type=int, default=15000, help="Maximum games to scan before stopping.")
    parser.add_argument("--seed", type=int, default=42, help="PRNG seed for deterministic sampling.")
    parser.add_argument("--validate", help="Validate an existing positions.json file and exit.")
    args = parser.parse_args()

    if args.validate:
        target = Path(args.validate)
        errors = validate_positions_file(target)
        if errors:
            print(f"Validation FAILED ({len(errors)} error(s)):", file=sys.stderr)
            for err in errors[:25]:
                print(f"  - {err}", file=sys.stderr)
            return 1
        data = json.loads(target.read_text(encoding="utf-8"))
        print(f"Validation PASSED: {len(data['positions'])} positions -> {data.get('countsByBucket')}")
        return 0

    source = args.input
    if args.lichess_latest:
        source = resolve_lichess_url()
        print(f"Streaming CC0 archive: {source}")
    if not source:
        parser.error("Provide --input <path-or-url> or --lichess-latest (or use --validate <file>).")

    payload = extract_positions(
        source=source,
        per_bucket=args.per_bucket,
        min_elo=args.min_elo,
        max_games=args.max_games,
        seed=args.seed,
    )

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    print(
        f"Wrote {len(payload['positions'])} positions from {payload['gamesScanned']} scanned games -> {out_path}"
    )
    print(f"Bucket counts: {payload['countsByBucket']}")

    errors = validate_positions_file(out_path)
    if errors:
        print(f"Self-validation FAILED ({len(errors)} error(s)):", file=sys.stderr)
        for err in errors[:25]:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print("Self-validation PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
