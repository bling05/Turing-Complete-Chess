import type { Board, Color, Kind, Move, Square } from "./board";

// How far a rook, bishop or queen line is followed. Gadgets keep every line
// blocked well inside this distance, which the verifier checks.
export const RAY_LIMIT = 4096;

const ROOK_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BISHOP_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const QUEEN_DIRS = [...ROOK_DIRS, ...BISHOP_DIRS];
const KNIGHT_JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

const SLIDES: Partial<Record<Kind, number[][]>> = { r: ROOK_DIRS, b: BISHOP_DIRS, q: QUEEN_DIRS };
const STEPS: Partial<Record<Kind, number[][]>> = { k: QUEEN_DIRS, n: KNIGHT_JUMPS };

const opponent = (color: Color): Color => (color === "w" ? "b" : "w");
const forward = (color: Color) => (color === "w" ? 1 : -1);

export function isAttacked(board: Board, x: number, y: number, by: Color, reach = RAY_LIMIT): boolean {
  for (const [dx, dy] of KNIGHT_JUMPS) {
    const p = board.get(x + dx, y + dy);
    if (p?.color === by && p.kind === "n") return true;
  }
  for (const [dx, dy] of QUEEN_DIRS) {
    const p = board.get(x + dx, y + dy);
    if (p?.color === by && p.kind === "k") return true;
  }
  for (const dx of [-1, 1]) {
    const p = board.get(x + dx, y - forward(by));
    if (p?.color === by && p.kind === "p") return true;
  }
  for (const [dirs, kinds] of [[ROOK_DIRS, ["r", "q"]], [BISHOP_DIRS, ["b", "q"]]] as const) {
    for (const [dx, dy] of dirs) {
      for (let i = 1; i <= reach; i++) {
        const p = board.get(x + dx * i, y + dy * i);
        if (!p) continue;
        if (p.color === by && (kinds as readonly string[]).includes(p.kind)) return true;
        break;
      }
    }
  }
  return false;
}

export function inCheck(board: Board, color: Color): boolean {
  const king = board.kings[color];
  return king !== undefined && isAttacked(board, king.x, king.y, opponent(color));
}

// Destinations the piece could reach ignoring whether its own king ends up in check.
export function pieceMoves(board: Board, from: Square): Square[] {
  const piece = board.get(from.x, from.y);
  if (!piece) return [];
  const targets: Square[] = [];
  const canLand = (x: number, y: number) => board.get(x, y)?.color !== piece.color;

  for (const [dx, dy] of SLIDES[piece.kind] ?? []) {
    for (let i = 1; i <= RAY_LIMIT; i++) {
      const x = from.x + dx * i;
      const y = from.y + dy * i;
      if (canLand(x, y)) targets.push({ x, y });
      if (board.get(x, y)) break;
    }
  }
  for (const [dx, dy] of STEPS[piece.kind] ?? []) {
    if (canLand(from.x + dx, from.y + dy)) targets.push({ x: from.x + dx, y: from.y + dy });
  }
  if (piece.kind === "p") {
    const y = from.y + forward(piece.color);
    if (!board.get(from.x, y)) targets.push({ x: from.x, y });
    for (const x of [from.x - 1, from.x + 1]) {
      if (board.get(x, y)?.color === opponent(piece.color)) targets.push({ x, y });
    }
  }
  return targets;
}

function leavesKingSafe(board: Board, move: Move): boolean {
  if (board.get(move.to.x, move.to.y)?.kind === "k") return false;
  const piece = board.get(move.from.x, move.from.y)!;
  const captured = board.move(move);
  const safe = !inCheck(board, piece.color);
  board.set(move.from.x, move.from.y, piece);
  board.set(move.to.x, move.to.y, captured);
  return safe;
}

export function isLegal(board: Board, move: Move): boolean {
  if (!board.get(move.from.x, move.from.y)) return false;
  if (!pieceMoves(board, move.from).some((s) => s.x === move.to.x && s.y === move.to.y)) return false;
  return leavesKingSafe(board, move);
}

// Every legal move for a side. Only works for a side whose pieces are all
// placed directly (not part of the repeating pattern), which is how Black is set up.
export function legalMoves(board: Board, color: Color): Move[] {
  return board.placed(color).flatMap(({ x, y }) => {
    const from = { x, y };
    return pieceMoves(board, from)
      .map((to) => ({ from, to }))
      .filter((move) => leavesKingSafe(board, move));
  });
}

export function status(board: Board, toMove: Color): "checkmate" | "stalemate" | "playing" {
  if (legalMoves(board, toMove).length > 0) return "playing";
  return inCheck(board, toMove) ? "checkmate" : "stalemate";
}
