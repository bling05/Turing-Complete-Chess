import type { Board, Kind, Square } from "../chess/board";
import type { Program } from "../lang/machine";
import { layout, MAX_MACHINE_PLIES, MachineRun, PROBE_STEPS, type Layout } from "./machineRun";
import { stationX, towerValue } from "./machineStage";

// Keeps the machine's instructions on the board too. To the right of
// the towers is one room per instruction, above a shelf of pawns. A White queen
// on the shelf, the program counter, stands under the instruction being run.
export const ROOM_WIDTH = 6;
export const SHELF_ROW = 2;
export const RAIL_ROW = 3;
export const CARD_ROW = 5;
// Columns within a room.
const SYMBOL = 0;
const TOWER = 2;
const NUMBER = 4;
// The shelf shields the king from the pieces above it, so it reaches past the rooms.
const SHELF_SPARE = 4;
const MAX_CARD_PAWNS = 40_000;

// One instruction. Towers and rooms are numbered from 1, so each number is a
// stack of at least one pawn.
export type Card =
  | { kind: "add" | "subtract"; tower: number; number: number }
  | { kind: "clear"; tower: number }
  | { kind: "test"; tower: number; number: number }
  | { kind: "jump"; number: number }
  | { kind: "checkmate" | "stalemate" };

// The symbol of each instruction, from the bottom up. Checkmate is a gap in
// the shelf with nothing above it.
export const SYMBOLS: Record<Card["kind"], Kind[]> = {
  add: ["p", "q"],
  subtract: ["q", "p"],
  clear: ["q"],
  test: ["n"],
  jump: ["b"],
  checkmate: [],
  stalemate: ["b", "b"],
};

export const roomX = (towers: number, room: number) => stationX(towers - 1) + 7 + ROOM_WIDTH * (room - 1);

// The instructions as cards, and where each card's instructions start and end. Runs of
// the same inc or dec become one card, and so do loops that count down to 0.
// Jumps to the next instruction are left out.
function makeCards({ instrs }: Program, tower: (reg: string) => number) {
  const targets = new Set(instrs.flatMap((i) => ("target" in i ? [i.target] : [])));
  const starts: number[] = [];
  const ends: number[] = [];
  const clears = (i: number) => {
    const [test, dec, jump] = instrs.slice(i, i + 3);
    return test.op === "jz" && test.target === i + 3 && dec?.op === "dec" && dec.reg === test.reg && jump?.op === "jmp" && jump.target === i && !targets.has(i + 1) && !targets.has(i + 2);
  };
  for (let i = 0; i < instrs.length; ) {
    const instr = instrs[i];
    let end = i + 1;
    if (clears(i)) end = i + 3;
    else if (instr.op === "inc" || instr.op === "dec") {
      for (let next = instrs[end]; next?.op === instr.op && next.reg === instr.reg && !targets.has(end); next = instrs[end]) end++;
    }
    if (instr.op !== "jmp" || instr.target !== i + 1) {
      starts.push(i);
      ends.push(end);
    }
    i = end;
  }
  const room = (target: number) => starts.findIndex((start) => start >= target) + 1;
  const cards = starts.map((start, i): Card => {
    const instr = instrs[start];
    const number = ends[i] - start;
    switch (instr.op) {
      case "inc":
        return { kind: "add", tower: tower(instr.reg), number };
      case "dec":
        return { kind: "subtract", tower: tower(instr.reg), number };
      case "jz":
        return clears(start) ? { kind: "clear", tower: tower(instr.reg) } : { kind: "test", tower: tower(instr.reg), number: room(instr.target) };
      case "jmp":
        return { kind: "jump", number: room(instr.target) };
      case "halt":
        return { kind: instr.stalemate ? "stalemate" : "checkmate" };
      case "jneg":
        throw new Error("stored programs have no negative numbers");
    }
  });
  return { cards, starts, ends };
}

// Towers for every register the code mentions, even in lines this run never reaches.
function planFor(program: Program): Layout {
  const { stations, highest } = layout(program);
  const known = new Set(stations.map(({ reg }) => reg));
  const extra = [...new Set(program.instrs.flatMap((i) => ("reg" in i ? [i.reg] : [])))].filter((reg) => !known.has(reg));
  return {
    stations: [...stations, ...extra.map((reg) => ({ reg, negative: false }))],
    highest: [...highest, ...extra.map(() => 0)],
  };
}

function placeCards(board: Board, cards: Card[], towers: number) {
  const put = (x: number, y: number, kind: Kind) => board.set(x, y, { color: "w", kind });
  for (let x = roomX(towers, 1) - SHELF_SPARE; x < roomX(towers, cards.length + 1) + SHELF_SPARE; x++) put(x, SHELF_ROW, "p");
  put(roomX(towers, 1) + SYMBOL, RAIL_ROW, "q");
  cards.forEach((card, i) => {
    const x = roomX(towers, i + 1);
    if (card.kind === "checkmate") board.set(x + SYMBOL, SHELF_ROW, undefined);
    SYMBOLS[card.kind].forEach((kind, up) => put(x + SYMBOL, CARD_ROW + up, kind));
    if ("tower" in card) for (let up = 0; up < card.tower; up++) put(x + TOWER, CARD_ROW + up, "p");
    if ("number" in card) for (let up = 0; up < card.number; up++) put(x + NUMBER, CARD_ROW + up, "p");
  });
}

// The program counter is on the shelf, or in the corridor once she has dropped.
export function counterSquare(board: Board, towers: number): Square {
  const find = (y: number) => board.occupied("row", y).find((x) => x >= roomX(towers, 1) && board.get(x, y)?.kind === "q");
  const x = find(RAIL_ROW);
  return x === undefined ? { x: find(0)!, y: 0 } : { x, y: RAIL_ROW };
}

// Which room the program counter is under.
export function currentRoom(board: Board, towers: number): number {
  return (counterSquare(board, towers).x - roomX(towers, 1) - SYMBOL) / ROOM_WIDTH + 1;
}

// Reads an instruction back from its pieces.
export function readCard(board: Board, towers: number, room: number): Card {
  const x = roomX(towers, room);
  if (!board.get(x + SYMBOL, SHELF_ROW)) return { kind: "checkmate" };
  const symbol = [0, 1].flatMap((up) => board.get(x + SYMBOL, CARD_ROW + up)?.kind ?? []).join("");
  const kind = (Object.keys(SYMBOLS) as Card["kind"][]).find((k) => SYMBOLS[k].join("") === symbol);
  const stack = (column: number) => {
    let height = 0;
    while (board.get(x + column, CARD_ROW + height)?.kind === "p") height++;
    return height;
  };
  switch (kind) {
    case "add":
    case "subtract":
    case "test":
      return { kind, tower: stack(TOWER), number: stack(NUMBER) };
    case "clear":
      return { kind, tower: stack(TOWER) };
    case "jump":
      return { kind, number: stack(NUMBER) };
    case "stalemate":
      return { kind };
    default:
      throw new Error(`no instruction in room ${room}`);
  }
}

// Plays White by a short rulebook that's the same for every program: look at
// the pieces above the program counter and do what they say.
export class ProgramRun extends MachineRun {
  readonly cards: Card[];
  private starts: number[];
  private ends: number[];
  private dryRoom = 1;

  constructor(
    program: Program,
    verify = false,
    private counting = false,
  ) {
    super(program, verify, counting, planFor(program), false);
    const { cards, starts, ends } = makeCards(program, (reg) => this.station(reg)! + 1);
    this.cards = cards;
    this.starts = starts;
    this.ends = ends;
    if (!counting) placeCards(this.stage.board, cards, this.stations.length);
  }

  // The lines of code a room's instruction came from.
  linesOf(room: number): number[] {
    return [...new Set(this.program.instrs.slice(this.starts[room - 1], this.ends[room - 1]).map((i) => i.line))];
  }

  private goTo(room: number) {
    const towers = this.stations.length;
    const from = this.counting ? this.dryRoom : currentRoom(this.stage.board, towers);
    if (from !== room) this.stage.carry({ x: roomX(towers, from) + SYMBOL, y: RAIL_ROW }, { x: roomX(towers, room) + SYMBOL, y: RAIL_ROW });
    this.dryRoom = room;
    this.machine.pc = this.starts[room - 1];
  }

  next() {
    const { machine, stage } = this;
    if (machine.halted) return;
    const towers = this.stations.length;
    const room = this.counting ? this.dryRoom : currentRoom(stage.board, towers);
    const card = this.counting ? this.cards[room - 1] : readCard(stage.board, towers, room);
    if (!this.counting && "tower" in card) stage.values[card.tower - 1] = towerValue(stage.board, card.tower - 1);
    machine.steps++;
    switch (card.kind) {
      case "add":
      case "subtract":
      case "clear": {
        const before = stage.values[card.tower - 1];
        const value = card.kind === "clear" ? 0 : Math.max(before + (card.kind === "add" ? card.number : -card.number), 0);
        stage.lift(card.tower - 1, value);
        machine.regs[this.stations[card.tower - 1].reg] = value;
        this.goTo(room + 1);
        break;
      }
      case "test":
        this.goTo(stage.test(card.tower - 1) ? card.number : room + 1);
        break;
      case "jump":
        this.goTo(card.number);
        break;
      case "checkmate":
      case "stalemate": {
        const instr = this.program.instrs[machine.pc];
        machine.halted = true;
        machine.stalemate = card.kind === "stalemate";
        if (instr.op === "halt") machine.error = instr.error;
        if (machine.stalemate) stage.stalemate();
        else stage.halt({ x: roomX(towers, room) + SYMBOL, y: RAIL_ROW });
      }
    }
    this.moveCounts.push(stage.plies);
  }
}

// Why a program's instructions can't be on the board, if they can't.
export function storedReason(program: Program): string | undefined {
  if (!program.unsigned || program.instrs.some((i) => i.op === "jneg")) return "it uses negative numbers";
  const run = new ProgramRun(program, false, true);
  const pawns = run.cards.reduce((sum, card) => sum + ("tower" in card ? card.tower : 0) + ("number" in card ? card.number : 0), 0);
  if (pawns > MAX_CARD_PAWNS) return "the program is too big";
  run.runToEnd(PROBE_STEPS);
  if (!run.done || run.stage.plies > MAX_MACHINE_PLIES) return "the run is too long";
  return undefined;
}
