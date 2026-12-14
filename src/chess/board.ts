export type Color = "w" | "b";
export type Kind = "k" | "q" | "r" | "b" | "n" | "p";
export type Piece = { color: Color; kind: Kind };
export type Square = { x: number; y: number };
export type Move = { from: Square; to: Square };
export type Placed = Square & { piece: Piece };

// Row, column, diagonal (x − y) and anti-diagonal (x + y).
export type Line = "row" | "col" | "diag" | "anti";
const LINES: Line[] = ["row", "col", "diag", "anti"];

export function lineOf(line: Line, x: number, y: number): [id: number, pos: number] {
  switch (line) {
    case "row":
      return [y, x];
    case "col":
      return [x, y];
    case "diag":
      return [x - y, x];
    case "anti":
      return [x + y, x];
  }
}

// First index in a sorted list whose value is at least `value`.
export function lowerBound(list: readonly number[], value: number): number {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (list[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}

type Index = Record<Line, Map<number, number[]>>;

// A board with no edges. Only occupied squares are stored, column by column,
// and each line keeps a sorted list of its occupied squares so long lines are
// cheap to follow. Emptied squares, columns and lines are kept rather than
// deleted, because deleting keys from a big Map over and over is slow.
export class Board {
  private columns = new Map<number, Map<number, Placed | undefined>>();
  private black = new Map<string, Placed>();
  private index: Index = { row: new Map(), col: new Map(), diag: new Map(), anti: new Map() };
  kings: Partial<Record<Color, Square>> = {};
  size = 0;

  get(x: number, y: number): Piece | undefined {
    return this.columns.get(x)?.get(y)?.piece;
  }

  // Positions of occupied squares along a line, sorted.
  occupied(line: Line, id: number): readonly number[] {
    return this.index[line].get(id) ?? [];
  }

  private lists(x: number, y: number): number[][] {
    const { row, col, diag, anti } = this.index;
    const list = (map: Map<number, number[]>, id: number) => {
      let found = map.get(id);
      if (!found) map.set(id, (found = []));
      return found;
    };
    return [list(row, y), list(col, x), list(diag, x - y), list(anti, x + y)];
  }

  private indexAdd(x: number, y: number) {
    const [row, col, diag, anti] = this.lists(x, y);
    row.splice(lowerBound(row, x), 0, x);
    col.splice(lowerBound(col, y), 0, y);
    diag.splice(lowerBound(diag, x), 0, x);
    anti.splice(lowerBound(anti, x), 0, x);
  }

  private indexRemove(x: number, y: number) {
    const [row, col, diag, anti] = this.lists(x, y);
    row.splice(lowerBound(row, x), 1);
    col.splice(lowerBound(col, y), 1);
    diag.splice(lowerBound(diag, x), 1);
    anti.splice(lowerBound(anti, x), 1);
  }

  set(x: number, y: number, piece: Piece | undefined) {
    let column = this.columns.get(x);
    if (!column) this.columns.set(x, (column = new Map()));
    const old = column.get(y)?.piece;
    if (old?.kind === "k" && this.kings[old.color]?.x === x && this.kings[old.color]?.y === y) {
      delete this.kings[old.color];
    }
    if (old && !piece) {
      this.indexRemove(x, y);
      this.size--;
    }
    if (!old && piece) {
      this.indexAdd(x, y);
      this.size++;
    }
    if (old?.color === "b") this.black.delete(`${x},${y}`);
    if (piece) {
      const placed = { x, y, piece };
      column.set(y, placed);
      if (piece.color === "b") this.black.set(`${x},${y}`, placed);
    } else if (old) column.set(y, undefined);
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
    if (color === "b") return [...this.black.values()];
    const result: Placed[] = [];
    for (const column of this.columns.values()) {
      for (const placed of column.values()) if (placed && (!color || placed.piece.color === color)) result.push(placed);
    }
    return result;
  }

  // Pieces inside a rectangle, without collecting the whole board.
  *piecesIn(minX: number, maxX: number, minY: number, maxY: number): Generator<Placed> {
    for (const [x, column] of this.columns) {
      if (x < minX || x > maxX) continue;
      for (const placed of column.values()) if (placed && placed.y >= minY && placed.y <= maxY) yield placed;
    }
  }

  clone(): Board {
    const copy = new Board();
    for (const [x, column] of this.columns) {
      const squares = [...column].filter(([, placed]) => placed);
      if (squares.length) copy.columns.set(x, new Map(squares));
    }
    copy.black = new Map(this.black);
    for (const line of LINES) {
      for (const [id, list] of this.index[line]) if (list.length) copy.index[line].set(id, list.slice());
    }
    copy.kings = { ...this.kings };
    copy.size = this.size;
    return copy;
  }
}
