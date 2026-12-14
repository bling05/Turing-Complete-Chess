import type { Board } from "../chess/board";
import { displayName } from "../lang/compile";
import type { MachineRun } from "../sim/machineRun";
import { FENCE_X, queenOffset, stationX, towerValue, tubeTop, WALKER_ROW, type GadgetRecord } from "../sim/machineStage";
import { CARD_ROW, counterSquare, currentRoom, ProgramRun, RAIL_ROW, ROOM_WIDTH, roomX, SHELF_ROW, type Card } from "../sim/programRun";
import type { Bounds, Outline, Ray } from "./BoardView";

const PART = "rgba(40, 38, 35, 0.7)";
const ACTIVE = "rgba(98, 196, 255, 0.95)";
const OPERATION = "rgba(245, 194, 66, 0.95)";
const OUTER = "rgba(232, 140, 210, 0.9)";
const RAY = "rgba(255, 70, 70, 0.8)";

function gadgetAt(gadgets: GadgetRecord[], ply: number): GadgetRecord | undefined {
  let low = 0;
  let high = gadgets.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (gadgets[mid].start <= ply) low = mid + 1;
    else high = mid;
  }
  return gadgets[low - 1];
}

// A register's value: its upward tower minus its downward one.
export function registerValue(run: MachineRun, board: Board, reg: string): number {
  const down = run.negativeStation(reg);
  return towerValue(board, run.station(reg)!) - (down === undefined ? 0 : towerValue(board, down));
}

// With the program on the board, the view opens on the last few towers and the first few steps.
const START_ROOMS = 8;
const START_TOWERS_WIDTH = 24;
const CLOSE_TOWER_WIDTH = 115;

function cardText(run: ProgramRun, card: Card): string {
  const name = "tower" in card ? displayName(run.stations[card.tower - 1].reg) : "";
  switch (card.kind) {
    case "add":
      return `${name} + ${card.number}`;
    case "subtract":
      return `${name} − ${card.number}`;
    case "clear":
      return `${name} = 0`;
    case "test":
      return `if ${name} = 0 go to step ${card.number}`;
    case "jump":
      return `go to step ${card.number}`;
    default:
      return card.kind;
  }
}

// The box around an instruction's pieces.
export function roomBounds(run: ProgramRun, room: number): Bounds {
  const x = roomX(run.stations.length, room);
  const card = run.cards[room - 1];
  const top = CARD_ROW + Math.max(2, "tower" in card ? card.tower : 0, "number" in card ? card.number : 0);
  return { minX: x, maxX: x + ROOM_WIDTH - 2, minY: CARD_ROW - 1, maxY: top };
}

export function towerBounds(run: MachineRun, station: number): Bounds {
  const x = stationX(station);
  return { minX: x - 5, maxX: x + 1, minY: 2, maxY: tubeTop(run.stage.highest[station]) };
}

// A numbered box around each instruction, with the one being run spelled out.
function roomOutlines(run: ProgramRun, board: Board): Outline[] {
  const towers = run.stations.length;
  const current = currentRoom(board, towers);
  const boxes = run.cards.map((_, i): Outline => ({ ...roomBounds(run, i + 1), label: `step ${i + 1}`, color: PART, labelAt: "top" }));
  // Last, so its longer label is on top.
  const [active] = boxes.splice(current - 1, 1);
  const x = roomX(towers, current);
  return [
    ...boxes,
    { ...active, label: `step ${current}: ${cardText(run, run.cards[current - 1])}`, color: OPERATION, glow: true, wide: true },
    { minX: x, maxX: x + ROOM_WIDTH - 2, minY: Math.min(SHELF_ROW, counterSquare(board, towers).y), maxY: RAIL_ROW, label: "program counter", color: OPERATION, bold: true, wide: true },
  ];
}

// Every gadget: the fences, all the towers and the queen that ends the game.
export function machineBounds(run: MachineRun): Bounds {
  const top = Math.max(...run.stage.highest.map(tubeTop));
  const maxX = run instanceof ProgramRun ? roomX(run.stations.length, run.cards.length + 1) + 4 : stationX(run.stations.length) + 3;
  return { minX: FENCE_X - 1, maxX, minY: WALKER_ROW - 4, maxY: top + 1 };
}

// Smaller than this many pixels a square, pieces are hard to make out.
const MIN_END_SQUARE = 11;

// Where to look for the mate at the end. If both pieces are in `start`, nothing
// moves. Otherwise it's a view of both, or of the queen first and then the king.
export function endBounds(run: MachineRun, board: Board, start: Bounds, width: number): { queen?: Bounds; king?: Bounds } {
  const queen = run instanceof ProgramRun ? counterSquare(board, run.stations.length).x : run.stage.halter.x;
  const king = board.kings.b!.x;
  const inView = (x: number) => x >= start.minX && x <= start.maxX;
  if (inView(queen) && inView(king)) return {};
  const both = { ...start, minX: Math.min(start.minX, king - ROOM_WIDTH), maxX: Math.max(start.maxX, queen + ROOM_WIDTH) };
  if (width / (both.maxX - both.minX) >= MIN_END_SQUARE) return { queen: both };
  const half = Math.floor((start.maxX - start.minX) / 2);
  const around = (x: number) => ({ ...start, minX: x - half, maxX: x + half });
  return { queen: around(queen), king: around(king) };
}

// A first look: up to `towers` towers, up to a little above where the queens start.
export function machineStart(run: MachineRun, towers = 6): Bounds {
  if (run instanceof ProgramRun) {
    const program = roomX(run.stations.length, 1);
    const rooms = Math.min(run.cards.length, START_ROOMS);
    return { minX: Math.max(-6, program - START_TOWERS_WIDTH), maxX: program + rooms * ROOM_WIDTH - 1, minY: WALKER_ROW - 3, maxY: 19 };
  }
  return { minX: -7, maxX: Math.min(stationX(run.stations.length - 1) + 3, stationX(towers - 1)), minY: WALKER_ROW - 3, maxY: 19 };
}

// As many towers as fit in `width` pixels with the pieces still visible. One
// or two are cut off on the right. If more have to go, it shows the middle
// ones, where the king spends most of his time.
export function machineClose(run: MachineRun, width: number): Bounds {
  const all = run.stations.length;
  const towers = Math.min(Math.max(Math.floor(width / CLOSE_TOWER_WIDTH), 3), all);
  const first = all - towers <= 2 ? 0 : Math.ceil((all - towers) / 2);
  return { ...machineStart(run), minX: stationX(first) - 6, maxX: stationX(first + towers - 1) + 2 };
}

// `landed` is false while the queen that mates is still dropping.
type Options = { parts: boolean; rays: boolean; pc?: number; landed: boolean };

export function machineParts(run: MachineRun, board: Board, ply: number, { parts, rays, pc, landed }: Options) {
  const outlines: Outline[] = [];
  const lines: Ray[] = [];
  const gadget = ply < run.stage.moves.length ? gadgetAt(run.stage.gadgets, ply) : undefined;
  const tops = run.stage.highest.map(tubeTop);

  if (rays && gadget?.kind === "test") {
    const k = stationX(gadget.station!);
    const value = towerValue(board, gadget.station!);
    const open1 = board.get(k + 1, 4)?.kind === "n";
    const open2 = board.get(k - 4, 4)?.kind === "n";
    if (value > 0 && open1) lines.push({ from: { x: k - 1, y: 3 + value }, to: { x: k - 1, y: 0 }, color: RAY });
    if (value === 0 && open2) lines.push({ from: { x: k + queenOffset(0)[0], y: 4 }, to: { x: k + 1, y: 0 }, color: RAY });
  }
  if (rays && landed) {
    for (const { from, to } of run.stage.shots) if (board.get(from.x, from.y)) lines.push({ from, to, color: RAY });
  }
  if (!parts) return { outlines, rays: lines };

  if (run instanceof ProgramRun) outlines.push(...roomOutlines(run, board));
  const operations = run instanceof ProgramRun ? [] : (run.program.operations ?? []);
  const opIndex = pc === undefined ? undefined : run.program.instrs[pc]?.operation;
  const span = (regs: string[], margin: number, label: string, color: string): Outline | undefined => {
    const stations = regs.flatMap((reg) => [run.station(reg), run.negativeStation(reg)]).filter((s) => s !== undefined);
    if (stations.length === 0) return undefined;
    const low = Math.min(...stations);
    const high = Math.max(...stations);
    const top = Math.max(...stations.map((s) => tops[s]));
    return { minX: stationX(low) - 6 - margin, maxX: stationX(high) + 2 + margin, minY: WALKER_ROW - 2 - margin, maxY: top + 1 + margin, label, color };
  };
  const op = opIndex === undefined ? undefined : operations[opIndex];
  if (op) {
    const outer = op.parent === undefined ? undefined : operations[op.parent];
    const inner = span(op.regs, 0, op.label, OPERATION);
    const around = outer && span(outer.regs, 2, outer.label, OUTER);
    if (around) outlines.push({ ...around, bold: true });
    if (inner) outlines.push({ ...inner, bold: true });
  }

  const values = new Map(run.order.map((reg) => [reg, registerValue(run, board, reg)]));
  run.stations.forEach(({ reg, negative }, station) => {
    const k = stationX(station);
    const active = gadget?.station === station;
    const value = values.get(reg)!;
    const name = displayName(reg);
    const shows = negative ? value < 0 : value >= 0 || run.negativeStation(reg) === undefined;
    outlines.push({
      ...towerBounds(run, station),
      label: shows ? `${name} = ${value.toLocaleString("en-US")}` : `${name} ${negative ? "< 0" : "≥ 0"}`,
      color: active && gadget?.kind === "step" ? ACTIVE : PART,
      glow: active && gadget?.kind === "step",
      labelAt: "inside",
    });
    outlines.push({
      minX: k - 4,
      maxX: k + 1,
      minY: 3,
      maxY: 4,
      label: active && gadget?.kind === "test" ? (negative ? "below zero?" : "zero test") : undefined,
      color: active && gadget?.kind === "test" ? ACTIVE : "rgba(40, 38, 35, 0.3)",
      glow: active && gadget?.kind === "test",
      labelAt: "top",
    });
  });

  const walkers = board.occupied("row", WALKER_ROW).filter((x) => board.get(x, WALKER_ROW)?.kind === "r");
  const walking = gadget?.kind === "walk" || gadget?.kind === "wait";
  if (walkers.length === 2) {
    outlines.push({ minX: walkers[0], maxX: walkers[1], minY: WALKER_ROW, maxY: 0, label: "carriage", color: walking ? ACTIVE : PART, glow: walking });
  }
  const last = stationX(run.stations.length - 1);
  outlines.push({ minX: -6, maxX: last + 3, minY: 0, maxY: 0, color: "rgba(40, 38, 35, 0.35)" });
  outlines.push({ minX: FENCE_X, maxX: FENCE_X, minY: -1, maxY: 1, label: "fences", color: PART });
  if (!(run instanceof ProgramRun)) {
    const { x, y } = run.stage.halter;
    const halting = gadget?.kind === "halt";
    outlines.push({ minX: x - 1, maxX: x + 1, minY: 0, maxY: y, label: "halt", color: halting ? ACTIVE : PART, glow: halting });
  }
  return { outlines, rays: lines };
}
