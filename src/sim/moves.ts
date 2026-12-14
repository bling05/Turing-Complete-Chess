import type { Move } from "../chess/board";

// A list of whole numbers that grows as needed. Typed arrays take far less
// memory than plain arrays of objects, which matters for runs of millions of moves.
export class IntList {
  data = new Int32Array(1 << 12);
  length = 0;

  push(value: number) {
    if (this.length === this.data.length) {
      const bigger = new Int32Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    this.data[this.length++] = value;
  }

  at(i: number) {
    return this.data[i];
  }
}

// Moves packed four numbers each: from x, from y, to x, to y.
export class MoveList {
  private numbers = new IntList();

  get length() {
    return this.numbers.length / 4;
  }

  push({ from, to }: Move) {
    this.numbers.push(from.x);
    this.numbers.push(from.y);
    this.numbers.push(to.x);
    this.numbers.push(to.y);
  }

  at(i: number): Move {
    const d = this.numbers.data;
    const k = 4 * i;
    return { from: { x: d[k], y: d[k + 1] }, to: { x: d[k + 2], y: d[k + 3] } };
  }
}
