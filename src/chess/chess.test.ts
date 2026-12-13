import { describe, expect, it } from "vitest";
import { Board, type Kind, type Piece } from "./board";
import { inCheck, isLegal, legalMoves, RAY_LIMIT, status } from "./rules";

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
  const wall: Piece = { color: "w", kind: "p" };

  it("reads pieces from a repeating pattern and records changes on top", () => {
    const board = new Board((x, y) => (y === -1 && x % 2 === 0 ? wall : undefined));
    expect(board.get(1_000_000, -1)).toEqual(wall);
    expect(board.get(1_000_001, -1)).toBeUndefined();
    board.set(1_000_000, -1, undefined);
    expect(board.get(1_000_000, -1)).toBeUndefined();
    expect(board.clone().get(2, -1)).toEqual(wall);
  });

  it("follows long lines far across the board", () => {
    const board = new Board();
    board.set(0, 0, { color: "b", kind: "k" });
    board.set(RAY_LIMIT, 0, { color: "w", kind: "r" });
    board.set(-50, -50, { color: "w", kind: "k" });
    expect(inCheck(board, "b")).toBe(true);
  });

  it("tracks kings as they move", () => {
    const board = place({ "0,0": "k", "7,0": "K" });
    board.move({ from: { x: 0, y: 0 }, to: { x: 1, y: 0 } });
    expect(board.kings.b).toEqual({ x: 1, y: 0 });
  });
});
