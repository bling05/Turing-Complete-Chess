import { describe, expect, it } from "vitest";
import { Board, type Kind } from "./board";
import { notation } from "./notation";
import { inCheck, isAttacked, isLegal, legalMoves, status } from "./rules";

const blackTargets = (board: Board) =>
  legalMoves(board, "b")
    .map((m) => `${m.to.x},${m.to.y}`)
    .sort();

// Pieces at explicit squares. Uppercase is White, lowercase is Black.
function place(pieces: Record<string, string>): Board {
  const board = new Board();
  for (const [square, ch] of Object.entries(pieces)) {
    const [x, y] = square.split(",").map(Number);
    board.set(x, y, { color: ch === ch.toUpperCase() ? "w" : "b", kind: ch.toLowerCase() as Kind });
  }
  return board;
}

describe("rules", () => {
  it("checkmate with a defended queen", () => {
    const board = place({ "0,0": "k", "0,1": "Q", "0,5": "R", "0,-3": "N", "20,20": "K" });
    expect(inCheck(board, "b")).toBe(true);
    expect(status(board, "b")).toBe("checkmate");
  });

  it("king can capture an undefended piece", () => {
    const board = place({ "0,0": "k", "0,1": "Q", "0,-3": "N", "20,20": "K" });
    expect(blackTargets(board)).toEqual(["0,1"]);
  });

  it("stalemate", () => {
    const board = place({ "0,0": "k", "2,1": "Q", "5,-1": "R", "-1,5": "R", "20,20": "K" });
    expect(inCheck(board, "b")).toBe(false);
    expect(status(board, "b")).toBe("stalemate");
  });

  it("king can't step back along the checking line", () => {
    const board = place({ "0,0": "k", "-5,0": "R", "20,20": "K" });
    expect(blackTargets(board)).toEqual(["-1,-1", "-1,1", "0,-1", "0,1", "1,-1", "1,1"]);
  });

  it("knights and pawns give check", () => {
    expect(inCheck(place({ "0,0": "k", "1,-2": "N", "9,9": "K" }), "b")).toBe(true);
    expect(inCheck(place({ "0,0": "k", "1,-1": "P", "9,9": "K" }), "b")).toBe(true);
    expect(inCheck(place({ "0,0": "k", "0,-1": "P", "9,9": "K" }), "b")).toBe(false);
  });

  it("pinned piece can't leave the line", () => {
    const board = place({ "0,0": "k", "0,2": "r", "-1,2": "p", "1,2": "p", "0,6": "R", "20,20": "K" });
    const rookMoves = legalMoves(board, "b").filter((m) => m.from.y === 2 && m.from.x === 0);
    expect(rookMoves.map((m) => m.to.y).sort()).toEqual([1, 3, 4, 5, 6]);
  });

  it("White can't leave its own king in check", () => {
    const board = place({ "4,3": "r", "4,1": "B", "4,0": "K", "9,9": "k" });
    expect(isLegal(board, { from: { x: 4, y: 1 }, to: { x: 5, y: 2 } })).toBe(false);
    expect(isLegal(board, { from: { x: 4, y: 0 }, to: { x: 3, y: 0 } })).toBe(true);
  });

  it("pieces move by their own rules", () => {
    const board = place({ "3,2": "N", "0,0": "K", "9,9": "k" });
    expect(isLegal(board, { from: { x: 3, y: 2 }, to: { x: 5, y: 3 } })).toBe(true);
    expect(isLegal(board, { from: { x: 3, y: 2 }, to: { x: 4, y: 3 } })).toBe(false);
  });
});

describe("infinite board", () => {
  it("follows lines across huge distances", () => {
    const board = place({ "0,0": "k", "100000,0": "R", "-50,-50": "K" });
    expect(inCheck(board, "b")).toBe(true);
    board.set(70000, 0, { color: "w", kind: "n" });
    expect(inCheck(board, "b")).toBe(false);
  });

  it("tracks kings as they move", () => {
    const board = place({ "0,0": "k", "7,0": "K" });
    board.move({ from: { x: 0, y: 0 }, to: { x: 1, y: 0 } });
    expect(board.kings.b).toEqual({ x: 1, y: 0 });
  });
});

describe("line index", () => {
  it("agrees with a slow check on random boards", () => {
    const kinds: Kind[] = ["q", "r", "b", "n", "p", "k"];
    let seed = 7;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % n;
    };
    const slow = (board: Board, x: number, y: number) =>
      board.pieces("w").some((p) => {
        const dx = x - p.x;
        const dy = y - p.y;
        if (dx === 0 && dy === 0) return false;
        const k = p.piece.kind;
        if (k === "k") return Math.abs(dx) <= 1 && Math.abs(dy) <= 1;
        if (k === "n") return Math.abs(dx * dy) === 2;
        if (k === "p") return Math.abs(dx) === 1 && dy === 1;
        const straight = dx === 0 || dy === 0;
        const diagonal = Math.abs(dx) === Math.abs(dy);
        if (!(k === "q" ? straight || diagonal : k === "r" ? straight : diagonal)) return false;
        const n = Math.max(Math.abs(dx), Math.abs(dy));
        for (let i = 1; i < n; i++) if (board.get(p.x + (Math.sign(dx) * i), p.y + Math.sign(dy) * i)) return false;
        return true;
      });
    for (let round = 0; round < 20; round++) {
      const board = new Board();
      for (let i = 0; i < 40; i++) board.set(rand(16) - 8, rand(16) - 8, { color: rand(3) ? "w" : "b", kind: kinds[rand(6)] });
      for (let x = -9; x <= 9; x++) for (let y = -9; y <= 9; y++) expect(isAttacked(board, x, y, "w")).toBe(slow(board, x, y));
    }
  });

  it("stays fast with thousands of pieces", () => {
    const board = new Board();
    for (let y = 2; y < 3000; y++) {
      board.set(-1, y, { color: "w", kind: "p" });
      board.set(1, y, { color: "w", kind: "p" });
    }
    board.set(0, 3000, { color: "w", kind: "q" });
    board.set(0, 0, { color: "b", kind: "k" });
    board.set(-50, -50, { color: "w", kind: "k" });
    const start = performance.now();
    for (let i = 0; i < 2000; i++) {
      expect(inCheck(board, "b")).toBe(true);
      legalMoves(board, "b");
    }
    expect(performance.now() - start).toBeLessThan(1000);
    board.set(0, 1500, { color: "w", kind: "n" });
    expect(inCheck(board, "b")).toBe(false);
  });
});

describe("notation", () => {
  const move = (fx: number, fy: number, tx: number, ty: number) => ({ from: { x: fx, y: fy }, to: { x: tx, y: ty } });

  it("writes a plain move and leaves the board as it was", () => {
    const board = place({ "0,0": "R", "20,20": "K", "-20,-20": "k" });
    expect(notation(board, move(0, 0, 0, 5))).toBe("R0,5");
    expect(board.get(0, 0)?.kind).toBe("r");
    expect(board.get(0, 5)).toBeUndefined();
  });

  it("adds the column, row or square when two pieces could go", () => {
    const columns = place({ "0,0": "R", "6,0": "R", "20,20": "K", "-20,-20": "k" });
    expect(notation(columns, move(0, 0, 3, 0))).toBe("R[0]3,0");
    const rows = place({ "0,0": "R", "0,6": "R", "20,20": "K", "-20,-20": "k" });
    expect(notation(rows, move(0, 0, 0, 3))).toBe("R[,0]0,3");
    const both = place({ "0,0": "Q", "4,0": "Q", "0,4": "Q", "20,23": "K", "-20,-7": "k" });
    expect(notation(both, move(0, 0, 4, 4))).toBe("Q[0,0]4,4");
  });

  it("skips a piece that is pinned", () => {
    const board = place({ "0,0": "R", "6,0": "R", "6,-2": "K", "6,5": "q", "-20,-20": "k" });
    expect(notation(board, move(0, 0, 3, 0))).toBe("R3,0");
  });

  it("marks captures, check and checkmate", () => {
    const capture = place({ "0,0": "R", "0,5": "n", "20,20": "K", "-20,-20": "k" });
    expect(notation(capture, move(0, 0, 0, 5))).toBe("Rx0,5");
    const check = place({ "0,0": "R", "20,20": "K", "5,5": "k" });
    expect(notation(check, move(0, 0, 0, 5))).toBe("R0,5+");
    const mate = place({ "0,0": "k", "5,1": "Q", "0,5": "R", "0,-3": "N", "20,20": "K" });
    expect(notation(mate, move(5, 1, 0, 1))).toBe("Q0,1#");
  });

  it("writes a pawn capture with its column", () => {
    const board = place({ "0,0": "P", "1,1": "n", "20,20": "K", "-20,-20": "k" });
    expect(notation(board, move(0, 0, 1, 1))).toBe("[0]x1,1");
  });
});
