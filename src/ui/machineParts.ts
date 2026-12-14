import type { Board } from "../chess/board";
import { displayName } from "../lang/compile";
import type { MachineRun } from "../sim/machineRun";
import { FENCE_X, queenOffset, stationX, tubeTop, WALKER_ROW, type GadgetRecord } from "../sim/machineStage";
import type { Bounds, Outline, Ray } from "./BoardView";

const PART = "rgba(40, 38, 35, 0.7)";
const ACTIVE = "rgba(98, 196, 255, 0.95)";
const OPERATION = "rgba(245, 194, 66, 0.95)";
const OUTER = "rgba(232, 140, 210, 0.9)";
const RAY = "rgba(255, 70, 70, 0.8)";

// A register's value, read from where its queen stands.
export function towerValue(board: Board, station: number): number {
  const k = stationX(station);
  const queen = board.occupied("col", k - 1).find((y) => y >= 4 && board.get(k - 1, y)?.kind === "q");
  return queen === undefined ? 0 : queen - 3;
}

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

// Every gadget: the fences, all the towers and the bishops.
export function machineBounds(run: MachineRun): Bounds {
  const top = Math.max(...run.stage.highest.map(tubeTop));
  return { minX: FENCE_X - 1, maxX: stationX(run.stations.length) + 13, minY: WALKER_ROW - 4, maxY: top + 1 };
}

// A first look: up to `towers` towers, up to a little above where the queens start.
export function machineStart(run: MachineRun, towers = 6): Bounds {
  return { minX: -7, maxX: Math.min(stationX(run.stations.length - 1) + 3, stationX(towers - 1)), minY: WALKER_ROW - 3, maxY: 19 };
}

type Options = { parts: boolean; rays: boolean; pc?: number };

export function machineParts(run: MachineRun, board: Board, ply: number, { parts, rays, pc }: Options) {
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
  if (rays) {
    for (const { from, to } of run.stage.shots) if (board.get(from.x, from.y)?.kind === "b") lines.push({ from, to, color: RAY });
  }
  if (!parts) return { outlines, rays: lines };

  const operations = run.program.operations ?? [];
  const opIndex = pc === undefined ? undefined : run.program.instrs[pc]?.operation;
  const span = (regs: string[], margin: number, label: string, color: string): Outline | undefined => {
    const stations = regs.flatMap((reg) => [run.station(reg), run.negativeStation(reg)]).filter((s) => s !== undefined);
    if (stations.length === 0) return undefined;
    const low = Math.min(...stations);
    const high = Math.max(...stations);
    const top = Math.max(...stations.map((s) => tops[s]));
    return { minX: stationX(low) - 6 - margin, maxX: stationX(high) + 2 + margin, minY: WALKER_ROW - 2 - margin, maxY: top + 1 + margin, label, color };
  };
  if (opIndex !== undefined) {
    const op = operations[opIndex];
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
      minX: k - 5,
      maxX: k + 1,
      minY: 2,
      maxY: tops[station],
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
  const [first, second] = run.stage.bishops;
  const parked = board.get(first.x, first.y)?.kind === "b" || board.get(second.x, second.y)?.kind === "b";
  if (parked) {
    const halting = gadget?.kind === "halt";
    outlines.push({ minX: first.x - 4, maxX: second.x + 4, minY: first.y - 1, maxY: first.y, label: "halting bishop pair", color: halting ? ACTIVE : PART, glow: halting });
  }
  return { outlines, rays: lines };
}
