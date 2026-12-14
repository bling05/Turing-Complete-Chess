import type { Board, Move, Square } from "./board";
import { attackersOf, inCheck, isLegal, status } from "./rules";

const square = ({ x, y }: Square) => `${x},${y}`;

// A move in algebraic notation, with squares written as column,row since the
// board has no edges. When two pieces of a kind could make the move, the
// starting column, row or both go in brackets: R[3]12,0. `board` is the
// position before the move, and is left as it was.
export function notation(board: Board, move: Move): string {
  const { from, to } = move;
  const piece = board.get(from.x, from.y);
  if (!piece) return "?";
  const capture = board.get(to.x, to.y) !== undefined;
  let text = piece.kind === "p" ? "" : piece.kind.toUpperCase();
  if (piece.kind === "p") {
    if (capture) text += `[${from.x}]`;
  } else if (piece.kind !== "k") {
    const rivals = attackersOf(board, to.x, to.y, piece.color, piece.kind).filter(
      (other) => (other.x !== from.x || other.y !== from.y) && isLegal(board, { from: other, to }),
    );
    if (rivals.length > 0) {
      if (rivals.every((other) => other.x !== from.x)) text += `[${from.x}]`;
      else if (rivals.every((other) => other.y !== from.y)) text += `[,${from.y}]`;
      else text += `[${square(from)}]`;
    }
  }
  text += (capture ? "x" : "") + square(to);

  const captured = board.move(move);
  const other = piece.color === "w" ? "b" : "w";
  if (inCheck(board, other)) text += other === "b" && status(board, "b") === "checkmate" ? "#" : "+";
  board.set(from.x, from.y, piece);
  board.set(to.x, to.y, captured);
  return text;
}
