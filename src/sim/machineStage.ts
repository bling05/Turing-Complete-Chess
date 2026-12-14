import { Board, type Piece, type Square } from "../chess/board";
import { isLegal, legalMoves, status } from "../chess/rules";
import { MoveList } from "./moves";

// The machine view's layout. The Black king walks along row 0, the corridor.
// Station r sits at corridor column K = 8r and holds one register: a White
// queen in a tube of pawns, whose height is the register's value.
const STATION_GAP = 8;
export const FENCE_X = -24;
const WHITE_KING = { x: FENCE_X, y: -20 };
export const WALKER_ROW = -3;
const BISHOP_ROW = -4;
const DOCK: Offset = [-3, 4];
const SHUTTER_1 = { closed: [-1, 3] as Offset, open: [1, 4] as Offset };
const SHUTTER_2 = { closed: [-2, 3] as Offset, open: [-4, 4] as Offset };
const SHIELDS: Offset[] = [[-3, 2], [-3, 3], [-4, 3], [-3, 5], [-5, 4]];
// Tube pawns reach this far above the highest value.
const TUBE_SPARE = 6;

type Offset = [number, number];

const W = (kind: Piece["kind"]): Piece => ({ color: "w", kind });
const same = (a: Square, b: Square) => a.x === b.x && a.y === b.y;

export const stationX = (station: number) => STATION_GAP * station;
export const queenOffset = (value: number): Offset => (value === 0 ? DOCK : [-1, 3 + value]);
// A tower's value, read from where its queen stands.
export function towerValue(board: Board, station: number): number {
  const k = stationX(station);
  const queen = board.occupied("col", k - 1).find((y) => y >= 4 && board.get(k - 1, y)?.kind === "q");
  return queen === undefined ? 0 : queen - 3;
}

export const tubeTop = (highest: number) => 3 + Math.max(highest, 1) + TUBE_SPARE;

export type Gadget = "wait" | "walk" | "step" | "test" | "halt" | "count";
export type GadgetRecord = { kind: Gadget; station?: number; start: number };

export class MachineStage {
  readonly board = new Board();
  readonly moves = new MoveList();
  readonly gadgets: GadgetRecord[] = [];
  readonly values: number[];
  // Left square of the pocket the king rests in. Walkers stand at pocket − 1 and pocket + 2.
  pocket = 0;
  // Moves played, which a dry run counts without a board.
  plies = 0;
  private kingX = 0;
  // Two bishops on squares of opposite colours, waiting to end the game.
  readonly bishops: [Square, Square];
  // Where the final pieces land and the corridor square each one hits.
  readonly shots: { from: Square; to: Square }[] = [];

  constructor(
    readonly highest: number[],
    private verify = false,
    private dry = false,
    withBishops = true,
  ) {
    const b = this.board;
    this.values = highest.map(() => 0);
    const parked = stationX(highest.length) + 8;
    this.bishops = [
      { x: parked, y: BISHOP_ROW },
      { x: parked + 1, y: BISHOP_ROW },
    ];
    if (dry) return;
    b.set(FENCE_X, 1, W("r"));
    b.set(FENCE_X, -1, W("r"));
    b.set(WHITE_KING.x, WHITE_KING.y, W("k"));
    b.set(-1, WALKER_ROW, W("r"));
    b.set(2, WALKER_ROW, W("r"));
    b.set(0, 0, { color: "b", kind: "k" });
    if (withBishops) for (const { x, y } of this.bishops) b.set(x, y, W("b"));
    highest.forEach((high, station) => {
      const at = (dx: number, dy: number, piece: Piece) => b.set(stationX(station) + dx, dy, piece);
      const top = tubeTop(high);
      for (let y = 5; y <= top; y++) at(-2, y, W("p"));
      for (let y = 3; y <= top; y++) at(0, y, W("p"));
      for (const [dx, dy] of SHIELDS) at(dx, dy, W("p"));
      at(...SHUTTER_1.closed, W("n"));
      at(...SHUTTER_2.closed, W("n"));
      at(...DOCK, W("q"));
    });
  }

  private at(station: number, [dx, dy]: Offset): Square {
    return { x: stationX(station) + dx, y: dy };
  }

  private corridor = (x: number): Square => ({ x, y: 0 });
  private walker = (x: number): Square => ({ x, y: WALKER_ROW });

  private white(from: Square, to: Square) {
    this.plies++;
    if (this.dry) return;
    const move = { from, to };
    if (this.verify && !isLegal(this.board, move)) throw new Error(`illegal White move ${JSON.stringify(move)}`);
    this.board.move(move);
    this.moves.push(move);
  }

  private black(x: number) {
    this.plies++;
    this.kingX = x;
    if (this.dry) return;
    const from = this.board.kings.b!;
    const to = this.corridor(x);
    if (this.verify) {
      const options = legalMoves(this.board, "b");
      if (options.length !== 1 || !same(options[0].to, to)) {
        const found = options.map((m) => `${m.to.x},${m.to.y}`).join(" ");
        throw new Error(`Black should have exactly one move, to ${x},0, but has ${options.length}: ${found}`);
      }
    }
    this.board.move({ from, to });
    this.moves.push({ from, to });
  }

  private play(from: Square, to: Square, king: number) {
    this.white(from, to);
    this.black(king);
  }

  private begin(kind: Gadget, station?: number) {
    if (!this.dry) this.gadgets.push({ kind, station, start: this.plies });
  }

  private get king() {
    return this.kingX;
  }

  private otherPocketSquare() {
    return this.king === this.pocket ? this.pocket + 1 : this.pocket;
  }

  // White makes a harmless king move, and Black swaps pocket squares.
  private tempo() {
    const king = this.dry ? WHITE_KING : this.board.kings.w!;
    this.white(king, same(king, WHITE_KING) ? { x: king.x, y: king.y - 1 } : WHITE_KING);
    this.black(this.otherPocketSquare());
  }

  private kingOn(side: "left" | "right") {
    if ((this.king === this.pocket) !== (side === "left")) {
      this.begin("wait");
      this.tempo();
    }
  }

  // Walks the pocket to {K, K + 1}. The far walker jumps ahead to hold the
  // new pocket, and the near one chases the king, one square per move.
  walkTo(station: number) {
    const target = stationX(station);
    const p = this.pocket;
    if (p === target) return;
    if (p < target) {
      this.kingOn("left");
      this.begin("walk");
      this.play(this.walker(p + 2), this.walker(target + 2), p + 1);
      for (let x = p; x < target; x++) this.play(this.walker(x - 1), this.walker(x), x + 2);
    } else {
      this.kingOn("right");
      this.begin("walk");
      this.play(this.walker(p - 1), this.walker(target - 1), p);
      for (let x = p + 2; x > target + 2; x--) this.play(this.walker(x), this.walker(x - 1), x - 3);
    }
    this.pocket = target;
  }

  step(station: number, delta: 1 | -1) {
    this.slide(station, this.values[station] + delta);
  }

  // Slides the register's queen up or down its tube in one move. To or from
  // the dock it stops at 1 on the way, since the dock is off the tube's line.
  slide(station: number, value: number) {
    if (this.values[station] === value) return;
    this.walkTo(station);
    this.lift(station, value);
  }

  // Moves the queen without bringing the king to her.
  lift(station: number, value: number) {
    const from = this.values[station];
    if (from === value) return;
    this.begin("step", station);
    const stops = [from, ...(from === 0 && value > 1 ? [1] : []), ...(value === 0 && from > 1 ? [1] : []), value];
    for (let i = 1; i < stops.length; i++) {
      this.play(this.at(station, queenOffset(stops[i - 1])), this.at(station, queenOffset(stops[i])), this.otherPocketSquare());
    }
    this.values[station] = value;
  }

  // Moves the program counter while the king waits.
  carry(from: Square, to: Square) {
    this.begin("count");
    this.play(from, to, this.otherPocketSquare());
  }

  // Opens both shutters and frees the square left of the pocket. The queen's
  // line then leaves the king one way out: left if the value is 0, right if not.
  test(station: number): boolean {
    this.walkTo(station);
    this.kingOn("left");
    this.begin("test", station);
    const k = stationX(station);
    const s1 = (side: keyof typeof SHUTTER_1) => this.at(station, SHUTTER_1[side]);
    const s2 = (side: keyof typeof SHUTTER_2) => this.at(station, SHUTTER_2[side]);
    this.play(s1("closed"), s1("open"), k + 1);
    this.play(s2("closed"), s2("open"), k);
    const zero = this.values[station] === 0;
    this.play(this.walker(k - 1), this.walker(k - 3), zero ? k - 1 : k + 1);
    if (zero) {
      this.play(this.walker(k + 2), this.walker(k), k - 2);
      this.play(s2("open"), s2("closed"), k - 1);
      this.play(s1("open"), s1("closed"), k - 2);
      this.pocket = k - 2;
    } else {
      this.play(s1("open"), s1("closed"), k);
      this.play(this.walker(k - 3), this.walker(k - 1), k + 1);
      this.play(s2("open"), s2("closed"), k);
    }
    return zero;
  }

  // Where a parked bishop's diagonal down-left crosses the diagonal up to corridor square x.
  private shoot(bishop: Square, x: number): Square {
    const d = bishop.x - bishop.y;
    const landing = { x: (x + d) / 2, y: (x - d) / 2 };
    this.shots.push({ from: landing, to: this.corridor(x) });
    return landing;
  }

  // A bishop sees only one colour, and the pocket's two squares differ. The
  // first bishop checks the king across the pocket, and the second mates it.
  halt() {
    this.kingOn("left");
    this.begin("halt");
    const p = this.pocket;
    const [first, second] = this.bishops;
    this.play(first, this.shoot(first, p), p + 1);
    this.white(second, this.shoot(second, p + 1));
    if (this.verify && status(this.board, "b") !== "checkmate") throw new Error("expected checkmate");
  }

  // One bishop covers the empty pocket square without checking the king.
  stalemate() {
    this.kingOn("left");
    this.begin("halt");
    const second = this.bishops[1];
    this.white(second, this.shoot(second, this.pocket + 1));
    if (this.verify && status(this.board, "b") !== "stalemate") throw new Error("expected stalemate");
  }

  // The program counter drops to the corridor and mates the king along it,
  // however far away he is.
  drop(from: Square) {
    this.begin("halt");
    const landing = this.corridor(from.x);
    this.shots.push({ from: landing, to: this.corridor(this.king) });
    this.white(from, landing);
    if (this.verify && status(this.board, "b") !== "checkmate") throw new Error("expected checkmate");
  }

  // The carriage closes to one square, which leaves the king no move.
  close() {
    this.kingOn("left");
    this.begin("halt");
    this.white(this.walker(this.pocket + 2), this.walker(this.pocket + 1));
    if (this.verify && status(this.board, "b") !== "stalemate") throw new Error("expected stalemate");
  }

  // Where the queen of each station stands, for drawing.
  queenSquare(station: number, value = this.values[station]): Square {
    return this.at(station, queenOffset(value));
  }
}
