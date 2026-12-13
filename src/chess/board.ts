export type Color = "w" | "b";
export type Kind = "k" | "q" | "r" | "b" | "n" | "p";
export type Piece = { color: Color; kind: Kind };
export type Square = { x: number; y: number };
export type Move = { from: Square; to: Square };

// Pieces from the repeating pattern. They must be White and never be kings.
export type BasePattern = (x: number, y: number) => Piece | undefined;

const key = (x: number, y: number) => `${x},${y}`;

export class Board {
  private changes = new Map<string, Piece | null>();
  kings: Partial<Record<Color, Square>> = {};

  constructor(private base: BasePattern = () => undefined) {}

  get(x: number, y: number): Piece | undefined {
    const change = this.changes.get(key(x, y));
    if (change === null) return undefined;
    return change ?? this.base(x, y);
  }

  set(x: number, y: number, piece: Piece | undefined) {
    const old = this.get(x, y);
    if (old?.kind === "k" && this.kings[old.color]?.x === x && this.kings[old.color]?.y === y) {
      delete this.kings[old.color];
    }
    this.changes.set(key(x, y), piece ?? null);
    if (piece?.kind === "k") this.kings[piece.color] = { x, y };
  }

  move({ from, to }: Move): Piece | undefined {
    const piece = this.get(from.x, from.y);
    const captured = this.get(to.x, to.y);
    this.set(from.x, from.y, undefined);
    this.set(to.x, to.y, piece);
    return captured;
  }

  // Pieces placed directly, on top of the base pattern.
  placed(color?: Color): (Square & { piece: Piece })[] {
    const result: (Square & { piece: Piece })[] = [];
    for (const [k, piece] of this.changes) {
      if (!piece || (color && piece.color !== color)) continue;
      const [x, y] = k.split(",").map(Number);
      result.push({ x, y, piece });
    }
    return result;
  }

  clone(): Board {
    const copy = new Board(this.base);
    copy.changes = new Map(this.changes);
    copy.kings = { ...this.kings };
    return copy;
  }
}
