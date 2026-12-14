import { Board, type Move, type Piece, type Square } from "../chess/board";
import { isLegal, legalMoves, status } from "../chess/rules";

// The machine view's layout. The Black king walks along row 0, the corridor.
// Station r sits at corridor column K = 8r and holds one register: a White
// queen in a tube of pawns, whose height is the register's value.
export const STATION_GAP = 8;
export const FENCE_X = -24;
const WHITE_KING = { x: FENCE_X, y: -20 };
export const WALKER_ROW = -3;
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
export const tubeTop = (highest: number) => 3 + Math.max(highest, 1) + TUBE_SPARE;

export type Gadget = "wait" | "walk" | "step" | "test" | "halt";
export type GadgetRecord = { kind: Gadget; station?: number; start: number };

export class MachineStage {
  readonly board = new Board();
  readonly moves: Move[] = [];
  readonly gadgets: GadgetRecord[] = [];
  readonly values: number[];
  // Left square of the pocket the king rests in. Walkers stand at pocket − 1 and pocket + 2.
  pocket = 0;
  // Moves played, which a dry run counts without a board.
  plies = 0;
  private kingX = 0;
  private haltQueen: Square;

  constructor(
    readonly highest: number[],
    private verify = false,
    private dry = false,
  ) {
    const b = this.board;
    this.values = highest.map(() => 0);
    this.haltQueen = { x: stationX(highest.length) + 8, y: WALKER_ROW };
    if (dry) return;
    b.set(FENCE_X, 1, W("r"));
    b.set(FENCE_X, -1, W("r"));
    b.set(WHITE_KING.x, WHITE_KING.y, W("k"));
    b.set(-1, WALKER_ROW, W("r"));
    b.set(2, WALKER_ROW, W("r"));
    b.set(0, 0, { color: "b", kind: "k" });
    b.set(this.haltQueen.x, this.haltQueen.y, W("q"));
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

  // Walkers step the pocket two squares at a time until it is {K, K + 1}.
  walkTo(station: number) {
    const target = stationX(station);
    while (this.pocket !== target) {
      const p = this.pocket;
      if (p < target) {
        this.kingOn("left");
        this.begin("walk");
        this.play(this.walker(p + 2), this.walker(p + 4), p + 1);
        this.play(this.walker(p - 1), this.walker(p), p + 2);
        this.play(this.walker(p), this.walker(p + 1), p + 3);
        this.pocket += 2;
      } else {
        this.kingOn("right");
        this.begin("walk");
        this.play(this.walker(p - 1), this.walker(p - 3), p);
        this.play(this.walker(p + 2), this.walker(p + 1), p - 1);
        this.play(this.walker(p + 1), this.walker(p), p - 2);
        this.pocket -= 2;
      }
    }
  }

  // Moves the register's queen one square up or down its tube.
  step(station: number, delta: 1 | -1) {
    this.walkTo(station);
    const value = this.values[station];
    this.begin("step", station);
    this.play(this.at(station, queenOffset(value)), this.at(station, queenOffset(value + delta)), this.otherPocketSquare());
    this.values[station] = value + delta;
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

  // The halt queen comes in along the walkers' row and checks along the corridor.
  halt() {
    this.kingOn("left");
    this.begin("halt");
    const p = this.pocket;
    this.play(this.haltQueen, this.walker(p + 6), p + 1);
    this.white(this.walker(p + 6), this.corridor(p + 6));
    if (this.verify && status(this.board, "b") !== "checkmate") throw new Error("expected checkmate");
  }

  // The front walker steps in to cover the king's only square without checking it.
  stalemate() {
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
