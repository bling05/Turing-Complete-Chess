import type { Board, Square } from "../chess/board";
import type { Program } from "../lang/machine";
import { MachineRun } from "../sim/machineRun";
import { SHELF_ROW, ProgramRun, ROOM_WIDTH, roomX } from "../sim/programRun";
import type { Run } from "../sim/run";
import type { Outline } from "./BoardView";
import { roomBounds, towerBounds } from "./machineParts";

const LINKED = "rgba(150, 220, 110, 0.95)";

// The lines of code behind the step box at `square`.
export function linesAt(run: Run | MachineRun, { x, y }: Square): number[] {
  if (!(run instanceof ProgramRun)) return [];
  const room = Math.floor((x - roomX(run.stations.length, 1)) / ROOM_WIDTH) + 1;
  if (room < 1 || room > run.cards.length) return [];
  const { maxX, maxY } = roomBounds(run, room);
  return x <= maxX && y >= SHELF_ROW && y <= maxY ? run.linesOf(room) : [];
}

function variablesOn({ instrs, vars }: Program, line: number) {
  return vars.filter((name) => instrs.some((i) => i.line === line && "reg" in i && i.reg === name));
}

// The step boxes a line of code became. Boards without steps show the
// variables the line uses instead.
export function linkedOutlines(run: Run | MachineRun, board: Board, line: number): Outline[] {
  const box = (bounds: Omit<Outline, "color">): Outline => ({ ...bounds, color: LINKED, glow: true });
  if (run instanceof ProgramRun) return run.cards.flatMap((_, i) => (run.linesOf(i + 1).includes(line) ? [box(roomBounds(run, i + 1))] : []));
  const names = variablesOn(run.program, line);
  if (run instanceof MachineRun) {
    const stations = names.flatMap((name) => [run.station(name), run.negativeStation(name)]).filter((s) => s !== undefined);
    return stations.map((station) => box(towerBounds(run, station)));
  }
  const around = ({ x, y }: Square) => box({ minX: x, maxX: x, minY: y, maxY: y });
  const knights = board.pieces("w").filter((p) => p.piece.kind === "n" && names.includes(run.laneAt(p)?.reg ?? ""));
  const king = board.kings.b;
  return [...knights, ...(king && names.some((name) => run.program.plot.includes(name)) ? [king] : [])].map(around);
}
