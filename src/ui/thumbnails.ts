import { compile } from "../lang/compile";
import { initialState, step } from "../lang/machine";

const MAX_STEPS = 5_000_000;

export type Thumbnail = { points: [number, number][] } | { ranks: number[] };
export type Request = { id: number; source: string; files?: string[] };

// The plotted path, keeping only the corners, or the final value of each file.
export function thumbnail(source: string, files?: string[]): Thumbnail {
  const program = compile(source);
  const state = initialState(program);
  if (files) {
    while (!state.halted && state.steps < MAX_STEPS) step(program, state);
    return { ranks: files.map((file) => state.regs[file]) };
  }
  const [xName, yName] = program.plot;
  const read = (): [number, number] => [state.regs[xName] ?? 0, -(state.regs[yName] ?? 0)];
  // Skip the setup before plot(), so the picture starts where the drawing does.
  const plotLine = program.plotLine ?? 0;
  while (!state.halted && state.steps < MAX_STEPS && program.instrs[state.pc].line <= plotLine) step(program, state);
  const points = [read()];
  while (!state.halted && state.steps < MAX_STEPS) {
    step(program, state);
    const [x, y] = read();
    const last = points[points.length - 1];
    if (x === last[0] && y === last[1]) continue;
    const before = points[points.length - 2];
    // Drop the middle point of three in a straight line.
    if (before && (x - last[0]) * (last[1] - before[1]) === (y - last[1]) * (last[0] - before[0])) points[points.length - 1] = [x, y];
    else points.push([x, y]);
  }
  return { points };
}
