import type { Square } from "../chess/board";
import { initialState, step, type MachineState, type Program } from "../lang/machine";
import { readLane, Stage, UNIT } from "./stage";

const PROBE_STEPS = 5_000_000;

// The lowest values the plotted variables reach, found by running the program
// once without the board.
function lowest(program: Program) {
  const state = initialState(program);
  const [xName, yName] = program.plot;
  let x = 0;
  let y = 0;
  while (!state.halted && state.steps < PROBE_STEPS) {
    step(program, state);
    x = Math.min(x, state.regs[xName] ?? 0);
    y = Math.min(y, state.regs[yName] ?? 0);
  }
  return { x: x * UNIT, y: y * UNIT };
}

// Runs a compiled program one instruction at a time, playing the chess moves
// for each one on a Stage.
export class Run {
  readonly machine: MachineState;
  readonly stage: Stage;
  private lanes = new Map<string, number>();
  // Number of chess moves played before each instruction, by step number.
  readonly moveCounts: number[] = [0];

  constructor(
    readonly program: Program,
    verify = false,
  ) {
    this.machine = initialState(program);
    const markers = [...program.vars, ...program.temps].filter((reg) => !program.plot.includes(reg));
    markers.forEach((reg, lane) => this.lanes.set(reg, lane));
    this.stage = new Stage(markers.length, verify, lowest(program));
  }

  // The variable a knight holds, and its value.
  laneAt(square: Square) {
    const { lane, value } = readLane(square, this.stage.anchor);
    const reg = [...this.lanes].find(([, l]) => l === lane)?.[0];
    return reg === undefined ? undefined : { reg, value };
  }

  get done() {
    return this.machine.halted;
  }

  next() {
    if (this.machine.halted) return;
    const instr = this.program.instrs[this.machine.pc];
    const reg = instr.op === "inc" || instr.op === "dec" ? instr.reg : undefined;
    const before = reg === undefined ? 0 : this.machine.regs[reg];
    step(this.program, this.machine);

    if (reg !== undefined && this.machine.regs[reg] !== before) {
      const up = this.machine.regs[reg] > before;
      const axis = this.program.plot.indexOf(reg);
      if (axis === 0) this.stage.step(up ? "right" : "left");
      else if (axis === 1) this.stage.step(up ? "up" : "down");
      else this.stage.moveKnight(this.lanes.get(reg)!, before, this.machine.regs[reg]);
    }
    if (this.machine.halted) {
      if (this.machine.stalemate) this.stage.stalemate();
      else this.stage.checkmate();
    }
    this.moveCounts.push(this.stage.moves.length);
  }

  runToEnd(maxSteps = 10_000_000) {
    while (!this.machine.halted && this.machine.steps < maxSteps) this.next();
  }
}
