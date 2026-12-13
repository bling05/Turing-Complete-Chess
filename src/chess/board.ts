export type Color = "w" | "b";
export type Kind = "k" | "q" | "r" | "b" | "n" | "p";
export type Piece = { color: Color; kind: Kind };
export type Square = { x: number; y: number };
export type Move = { from: Square; to: Square };
export type Placed = Square & { piece: Piece };

const key = (x: number, y: number) => `${x},${y}`;

// A board with no edges. Only occupied squares are stored.
export class Board {
  private squares = new Map<string, Placed>();
  kings: Partial<Record<Color, Square>> = {};

  get(x: number, y: number): Piece | undefined {
    return this.squares.get(key(x, y))?.piece;
  }

  set(x: number, y: number, piece: Piece | undefined) {
    const old = this.get(x, y);
    if (old?.kind === "k" && this.kings[old.color]?.x === x && this.kings[old.color]?.y === y) {
      delete this.kings[old.color];
    }
    if (piece) this.squares.set(key(x, y), { x, y, piece });
    else this.squares.delete(key(x, y));
    if (piece?.kind === "k") this.kings[piece.color] = { x, y };
  }

  move({ from, to }: Move): Piece | undefined {
    const piece = this.get(from.x, from.y);
    const captured = this.get(to.x, to.y);
    this.set(from.x, from.y, undefined);
    this.set(to.x, to.y, piece);
    return captured;
  }

  pieces(color?: Color): Placed[] {
    const result: Placed[] = [];
    for (const placed of this.squares.values()) {
      if (!color || placed.piece.color === color) result.push(placed);
    }
    return result;
  }

  clone(): Board {
    const copy = new Board();
    copy.squares = new Map(this.squares);
    copy.kings = { ...this.kings };
    return copy;
  }
}
