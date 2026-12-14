import { Board, type Move, type Piece, type Square } from "../chess/board";
import { isLegal, legalMoves, status } from "../chess/rules";
import { MoveList } from "./moves";

// Squares per unit of a plotted variable.
export const UNIT = 2;

// The White king and the knight lanes sit below and left of `anchor`, which is
// below and left of everywhere the king goes, so no rook line ever crosses them.
const WHITE_KING = { x: -9, y: -30 };
const ROOK: Piece = { color: "w", kind: "r" };
const KNIGHT: Piece = { color: "w", kind: "n" };

// Where the six prison rooks rest around a pocket whose left square is (0, 0).
// Two cover the rows above and below, two cover the columns either side,
// and two are spares for turning corners.
const REST = [
  { x: -1, y: 4 },
  { x: 2, y: -4 },
  { x: 5, y: 1 },
  { x: -4, y: -1 },
  { x: 6, y: 6 },
  { x: 7, y: -7 },
];

// Extra variables are White knights hopping down lanes far from the king.
// Values below zero use a second track just to the right of the first.
export function laneSquare(lane: number, value: number, anchor: Square = { x: 0, y: 0 }): Square {
  const x = anchor.x - 12 - 4 * lane;
  if (value >= 0) return { x: x + (value % 2), y: anchor.y - 12 - 2 * value };
  return { x: x + 2 + ((1 - value) % 2), y: anchor.y - 11 + 2 * value };
}

// The lane a knight's square is in, and the value it stands for.
export function readLane({ x, y }: Square, anchor: Square) {
  const lane = Math.ceil((anchor.x - 12 - x) / 4);
  const negative = x - (anchor.x - 12 - 4 * lane) >= 2;
  return { lane, value: negative ? (y - anchor.y + 11) / 2 : (anchor.y - 12 - y) / 2 };
}

export type Step = "right" | "left" | "up" | "down";
type Offset = [number, number];

const same = (a: Square, b: Square) => a.x === b.x && a.y === b.y;

// Rook moves that put the prison back in its rest position after each step.
// They're the same every time relative to the pocket, so they're found once.
const tidyPlans = new Map<Step, Move[]>();

export class Stage {
  readonly board = new Board();
  readonly moves = new MoveList();
  // Left square of the pocket the king rests in.
  pocket: Square = { x: 0, y: 0 };
  private home: Square;

  constructor(
    lanes: number,
    private verify = false,
    readonly anchor: Square = { x: 0, y: 0 },
  ) {
    this.home = { x: anchor.x + WHITE_KING.x, y: anchor.y + WHITE_KING.y };
    this.board.set(this.home.x, this.home.y, { color: "w", kind: "k" });
    this.board.set(0, 0, { color: "b", kind: "k" });
    for (const { x, y } of REST) this.board.set(x, y, ROOK);
    for (let lane = 0; lane < lanes; lane++) {
      const { x, y } = laneSquare(lane, 0, anchor);
      this.board.set(x, y, KNIGHT);
    }
  }

  private at([dx, dy]: Offset): Square {
    return { x: this.pocket.x + dx, y: this.pocket.y + dy };
  }

  private white(from: Square, to: Square) {
    const move = { from, to };
    if (this.verify && !isLegal(this.board, move)) throw new Error(`illegal White move ${JSON.stringify(move)}`);
    this.board.move(move);
    this.moves.push(move);
  }

  private black(to: Square) {
    const from = this.board.kings.b!;
    if (this.verify) {
      const options = legalMoves(this.board, "b");
      if (options.length !== 1 || !same(options[0].to, to)) {
        throw new Error(`Black should have exactly one move, to ${to.x},${to.y}, but has ${options.length}`);
      }
    }
    this.board.move({ from, to });
    this.moves.push({ from, to });
  }

  private otherPocketSquare(): Square {
    const king = this.board.kings.b!;
    return { x: king.x === this.pocket.x ? this.pocket.x + 1 : this.pocket.x, y: this.pocket.y };
  }

  // White makes a harmless king move, and Black steps to `to`.
  private tempo(to = this.otherPocketSquare()) {
    const king = this.board.kings.w!;
    this.white(king, same(king, this.home) ? { x: king.x, y: king.y - 1 } : this.home);
    this.black(to);
  }

  private kingOn(side: "left" | "right") {
    const onLeft = this.board.kings.b!.x === this.pocket.x;
    if (onLeft !== (side === "left")) this.tempo();
  }

  private play(from: Offset, to: Offset, king: Offset) {
    this.white(this.at(from), this.at(to));
    this.black(this.at(king));
  }

  step(direction: Step) {
    switch (direction) {
      case "right":
        this.kingOn("left");
        this.play([2, -4], [4, -4], [1, 0]);
        this.play([-1, 4], [0, 4], [2, 0]);
        this.play([0, 4], [1, 4], [3, 0]);
        this.pocket.x += UNIT;
        break;
      case "left":
        this.kingOn("right");
        this.play([-1, 4], [-3, 4], [0, 0]);
        this.play([2, -4], [1, -4], [-1, 0]);
        this.play([1, -4], [0, -4], [-2, 0]);
        this.pocket.x -= UNIT;
        break;
      case "up":
      case "down": {
        const d = direction === "up" ? 1 : -1;
        this.kingOn("right");
        this.play([6, 6], [1, 6], [0, 0]);
        this.play(d > 0 ? [5, 1] : [-4, -1], d > 0 ? [5, 3] : [-4, -3], [0, d]);
        this.play(d > 0 ? [-4, -1] : [5, 1], d > 0 ? [-4, 0] : [5, 0], [0, 2 * d]);
        this.tempo(this.at([0, d]));
        this.play([7, -7], [7, d], [0, 2 * d]);
        this.play([1, 6], [6, 6], [1, 2 * d]);
        this.pocket.y += UNIT * d;
        break;
      }
    }
    this.tidy(direction);
  }

  moveKnight(lane: number, from: number, to: number) {
    this.white(laneSquare(lane, from, this.anchor), laneSquare(lane, to, this.anchor));
    this.black(this.otherPocketSquare());
  }

  checkmate() {
    this.kingOn("left");
    this.white(this.at([2, -4]), this.at([2, 0]));
    if (this.verify && status(this.board, "b") !== "checkmate") throw new Error("expected checkmate");
  }

  // The right-hand rook steps in to cover the king's only square without checking it.
  stalemate() {
    this.kingOn("left");
    this.white(this.at([2, -4]), this.at([1, -4]));
    if (this.verify && status(this.board, "b") !== "stalemate") throw new Error("expected stalemate");
  }

  private tidy(direction: Step) {
    let plan = tidyPlans.get(direction);
    if (!plan) {
      plan = this.findTidyPlan();
      tidyPlans.set(direction, plan);
    }
    for (const { from, to } of plan) {
      this.white(this.at([from.x, from.y]), this.at([to.x, to.y]));
      this.black(this.otherPocketSquare());
    }
  }

  // Both pocket squares must leave Black exactly one move: to the other one.
  private pocketHolds(board: Board, pocket = this.pocket): boolean {
    const king = board.kings.b!;
    const squares = [pocket, { x: pocket.x + 1, y: pocket.y }];
    const test = board.clone();
    test.set(king.x, king.y, undefined);
    return squares.every((square, i) => {
      test.set(square.x, square.y, { color: "b", kind: "k" });
      const options = legalMoves(test, "b");
      test.set(square.x, square.y, undefined);
      return options.length === 1 && same(options[0].to, squares[1 - i]);
    });
  }

  // Searches on a copy holding just the king and the prison, in a fixed order,
  // so the plan doesn't depend on the rest of the board. Backtracks when stuck.
  private findTidyPlan(): Move[] {
    const p = this.pocket;
    const board = new Board();
    const king = this.board.kings.b!;
    board.set(king.x - p.x, king.y - p.y, { color: "b", kind: "k" });
    const rooks = this.board
      .pieces("w")
      .filter((r) => r.piece.kind === "r")
      .map((r) => ({ x: r.x - p.x, y: r.y - p.y }))
      .sort((a, b) => a.x - b.x || a.y - b.y);
    for (const { x, y } of rooks) board.set(x, y, ROOK);
    const holds = (b: Board) => this.pocketHolds(b, { x: 0, y: 0 });
    const plan: Move[] = [];

    const search = (depth: number): boolean => {
      const placed = (s: Square) => board.get(s.x, s.y)?.kind === "r";
      const current = board
        .pieces("w")
        .map((r) => ({ x: r.x, y: r.y }))
        .sort((a, b) => a.x - b.x || a.y - b.y);
      const misplaced = current.filter((r) => !REST.some((t) => same(t, r)));
      if (misplaced.length === 0) return true;
      if (depth === 0) return false;
      for (const rook of misplaced) {
        for (const target of REST.filter((t) => !placed(t))) {
          const paths = rook.x === target.x || rook.y === target.y ? [[target]] : [[{ x: rook.x, y: target.y }, target], [{ x: target.x, y: rook.y }, target]];
          for (const path of paths) {
            let from: Square = rook;
            let made = 0;
            let ok = true;
            for (const to of path) {
              if (!isLegal(board, { from, to })) {
                ok = false;
                break;
              }
              board.move({ from, to });
              plan.push({ from, to });
              made++;
              from = to;
              if (!holds(board)) {
                ok = false;
                break;
              }
            }
            if (ok && search(depth - 1)) return true;
            for (; made > 0; made--) {
              const m = plan.pop()!;
              board.move({ from: m.to, to: m.from });
            }
          }
        }
      }
      return false;
    };
    if (search(8)) return plan;
    throw new Error("couldn't put the prison rooks back in place");
  }
}
