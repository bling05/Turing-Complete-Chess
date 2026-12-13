import type { Board, Square } from "../chess/board";

export type Leak = { from: Square; dx: number; dy: number };

const DIRS = {
  r: [[1, 0], [-1, 0], [0, 1], [0, -1]],
  b: [[1, 1], [1, -1], [-1, 1], [-1, -1]],
} as const;

// Lines from placed rooks, bishops and queens that run further than `reach`
// without hitting a piece. On an infinite board those can reach other gadgets.
export function findLeaks(board: Board, reach: number): Leak[] {
  const leaks: Leak[] = [];
  for (const { x, y, piece } of board.placed()) {
    const dirs = piece.kind === "q" ? [...DIRS.r, ...DIRS.b] : piece.kind === "r" ? DIRS.r : piece.kind === "b" ? DIRS.b : [];
    for (const [dx, dy] of dirs) {
      let blocked = false;
      for (let i = 1; i <= reach && !blocked; i++) blocked = board.get(x + dx * i, y + dy * i) !== undefined;
      if (!blocked) leaks.push({ from: { x, y }, dx, dy });
    }
  }
  return leaks;
}
