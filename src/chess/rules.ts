import { lineOf, lowerBound, type Board, type Color, type Kind, type Line, type Move, type Placed, type Square } from "./board";

const LINES: Line[] = ["row", "col", "diag", "anti"];

const KING_STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT_JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

// How far legalMoves follows a sliding piece's line. Only matters for Black,
// which never has sliding pieces in this project.
const SLIDE_LIMIT = 64;

const opponent = (color: Color): Color => (color === "w" ? "b" : "w");
const forward = (color: Color) => (color === "w" ? 1 : -1);

function lineBetween(from: Square, to: Square): Line {
  if (from.y === to.y) return "row";
  if (from.x === to.x) return "col";
  return to.x - from.x === to.y - from.y ? "diag" : "anti";
}

function pathClear(board: Board, from: Square, to: Square): boolean {
  const line = lineBetween(from, to);
  const [id, a] = lineOf(line, from.x, from.y);
  const b = lineOf(line, to.x, to.y)[1];
  const list = board.occupied(line, id);
  const i = lowerBound(list, Math.min(a, b) + 1);
  return i >= list.length || list[i] >= Math.max(a, b);
}

function squareOn(line: Line, id: number, pos: number): Square {
  switch (line) {
    case "row":
      return { x: pos, y: id };
    case "col":
      return { x: id, y: pos };
    case "diag":
      return { x: pos, y: pos - id };
    case "anti":
      return { x: pos, y: id - pos };
  }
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

function slides(board: Board, line: Line, id: number, pos: number, by: Color, kind: Kind) {
  const { x, y } = squareOn(line, id, pos);
  const piece = board.get(x, y)!;
  return piece.color === by && (piece.kind === "q" || piece.kind === kind);
}

const has = (board: Board, x: number, y: number, by: Color, kind: Kind) => {
  const piece = board.get(x, y);
  return piece?.color === by && piece.kind === kind;
};

// Pieces of one kind and color that attack the square: the step and jump
// squares for short-range pieces, the nearest piece on each line for sliders.
export function attackersOf(board: Board, x: number, y: number, by: Color, kind: Kind): Square[] {
  const found: Square[] = [];
  const near = (steps: number[][]) => {
    for (const [dx, dy] of steps) if (has(board, x + dx, y + dy, by, kind)) found.push({ x: x + dx, y: y + dy });
  };
  if (kind === "n") near(KNIGHT_JUMPS);
  else if (kind === "k") near(KING_STEPS);
  else if (kind === "p") near([-1, 1].map((dx) => [dx, -forward(by)]));
  else {
    for (const line of LINES) {
      const straight = line === "row" || line === "col";
      if ((kind === "r" && !straight) || (kind === "b" && straight)) continue;
      const [id, pos] = lineOf(line, x, y);
      const list = board.occupied(line, id);
      const i = lowerBound(list, pos);
      const after = list[i] === pos ? i + 1 : i;
      for (const p of [list[i - 1], list[after]]) {
        if (p === undefined) continue;
        const square = squareOn(line, id, p);
        if (has(board, square.x, square.y, by, kind)) found.push(square);
      }
    }
  }
  return found;
}

// Works backwards from the square: short-range attackers first, then the
// nearest piece in each of the eight directions.
export function isAttacked(board: Board, x: number, y: number, by: Color): boolean {
  if (KNIGHT_JUMPS.some(([dx, dy]) => has(board, x + dx, y + dy, by, "n"))) return true;
  if (KING_STEPS.some(([dx, dy]) => has(board, x + dx, y + dy, by, "k"))) return true;
  const behind = y - forward(by);
  if (has(board, x - 1, behind, by, "p") || has(board, x + 1, behind, by, "p")) return true;
  for (const line of LINES) {
    const [id, pos] = lineOf(line, x, y);
    const list = board.occupied(line, id);
    if (list.length === 0) continue;
    const slider = line === "row" || line === "col" ? "r" : "b";
    const i = lowerBound(list, pos);
    if (i > 0 && slides(board, line, id, list[i - 1], by, slider)) return true;
    const after = list[i] === pos ? i + 1 : i;
    if (after < list.length && slides(board, line, id, list[after], by, slider)) return true;
  }
  return false;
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

// A king may step to any square its own side doesn't hold and the other side
// doesn't attack, judged with the king lifted off so it can't hide behind itself.
function kingMoves(board: Board, from: Square, color: Color): Move[] {
  const king = board.get(from.x, from.y)!;
  board.set(from.x, from.y, undefined);
  const moves = KING_STEPS.map(([dx, dy]) => ({ from, to: { x: from.x + dx, y: from.y + dy } })).filter(({ to }) => {
    const target = board.get(to.x, to.y);
    return target?.color !== color && target?.kind !== "k" && !isAttacked(board, to.x, to.y, opponent(color));
  });
  board.set(from.x, from.y, king);
  return moves;
}

export function legalMoves(board: Board, color: Color): Move[] {
  return board.pieces(color).flatMap(({ x, y, piece }) => {
    const from = { x, y };
    if (piece.kind === "k") return kingMoves(board, from, color);
    return candidateTargets(board, from)
      .map((to) => ({ from, to }))
      .filter((move) => canMove(board, move) && leavesKingSafe(board, move));
  });
}

export function status(board: Board, toMove: Color): "checkmate" | "stalemate" | "playing" {
  if (legalMoves(board, toMove).length > 0) return "playing";
  return inCheck(board, toMove) ? "checkmate" : "stalemate";
}
