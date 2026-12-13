import type { Board, Color, Move, Placed, Square } from "./board";

const KING_STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT_JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

// How far legalMoves follows a sliding piece's line. Only matters for Black,
// which never has sliding pieces in this project.
const SLIDE_LIMIT = 64;

const opponent = (color: Color): Color => (color === "w" ? "b" : "w");
const forward = (color: Color) => (color === "w" ? 1 : -1);

function pathClear(board: Board, from: Square, to: Square): boolean {
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  const length = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  if (length < 16) {
    for (let i = 1; i < length; i++) if (board.get(from.x + dx * i, from.y + dy * i)) return false;
    return true;
  }
  return !board.pieces().some(({ x, y }) => {
    const ox = x - from.x;
    const oy = y - from.y;
    const steps = dx !== 0 ? ox / dx : oy / dy;
    return Number.isInteger(steps) && steps > 0 && steps < length && ox === dx * steps && oy === dy * steps;
  });
}

// Whether the piece on `from` attacks `to`, ignoring whose turn it is.
function attacks(board: Board, { x, y, piece }: Placed, to: Square): boolean {
  const dx = to.x - x;
  const dy = to.y - y;
  if (dx === 0 && dy === 0) return false;
  switch (piece.kind) {
    case "k":
      return Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
    case "n":
      return (Math.abs(dx) === 1 && Math.abs(dy) === 2) || (Math.abs(dx) === 2 && Math.abs(dy) === 1);
    case "p":
      return Math.abs(dx) === 1 && dy === forward(piece.color);
    case "r":
      return (dx === 0 || dy === 0) && pathClear(board, { x, y }, to);
    case "b":
      return Math.abs(dx) === Math.abs(dy) && pathClear(board, { x, y }, to);
    case "q":
      return (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) && pathClear(board, { x, y }, to);
  }
}

export function isAttacked(board: Board, x: number, y: number, by: Color): boolean {
  return board.pieces(by).some((placed) => attacks(board, placed, { x, y }));
}

export function inCheck(board: Board, color: Color): boolean {
  const king = board.kings[color];
  return king !== undefined && isAttacked(board, king.x, king.y, opponent(color));
}

function canMove(board: Board, move: Move): boolean {
  const placed = { ...move.from, piece: board.get(move.from.x, move.from.y)! };
  const target = board.get(move.to.x, move.to.y);
  if (target?.color === placed.piece.color || target?.kind === "k") return false;
  if (placed.piece.kind !== "p") return attacks(board, placed, move.to);
  const dy = move.to.y - move.from.y;
  if (dy !== forward(placed.piece.color)) return false;
  if (move.to.x === move.from.x) return !target;
  return Math.abs(move.to.x - move.from.x) === 1 && target !== undefined;
}

function leavesKingSafe(board: Board, move: Move): boolean {
  const piece = board.get(move.from.x, move.from.y)!;
  const captured = board.move(move);
  const safe = !inCheck(board, piece.color);
  board.set(move.from.x, move.from.y, piece);
  board.set(move.to.x, move.to.y, captured);
  return safe;
}

export function isLegal(board: Board, move: Move): boolean {
  if (!board.get(move.from.x, move.from.y)) return false;
  return canMove(board, move) && leavesKingSafe(board, move);
}

function candidateTargets(board: Board, from: Square): Square[] {
  const piece = board.get(from.x, from.y)!;
  const steps = piece.kind === "n" ? KNIGHT_JUMPS : KING_STEPS;
  const reach = piece.kind === "k" || piece.kind === "n" ? 1 : piece.kind === "p" ? 1 : SLIDE_LIMIT;
  const targets: Square[] = [];
  for (const [dx, dy] of steps) {
    for (let i = 1; i <= reach; i++) targets.push({ x: from.x + dx * i, y: from.y + dy * i });
  }
  if (piece.kind === "p") targets.push({ x: from.x, y: from.y + forward(piece.color) });
  return targets;
}

export function legalMoves(board: Board, color: Color): Move[] {
  return board.pieces(color).flatMap(({ x, y }) => {
    const from = { x, y };
    return candidateTargets(board, from)
      .map((to) => ({ from, to }))
      .filter((move) => canMove(board, move) && leavesKingSafe(board, move));
  });
}

export function status(board: Board, toMove: Color): "checkmate" | "stalemate" | "playing" {
  if (legalMoves(board, toMove).length > 0) return "playing";
  return inCheck(board, toMove) ? "checkmate" : "stalemate";
}
