import { initialState, step, type MachineState, type Program } from "../lang/machine";
import { Stage } from "./stage";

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
    this.stage = new Stage(markers.length, verify);
  }

  get done() {
    return this.machine.halted;
  }

  next() {
    if (this.machine.halted) return;
    const instr = this.program.instrs[this.machine.pc];
    const reg = "reg" in instr && instr.op !== "jz" ? instr.reg : undefined;
    const before = reg === undefined ? 0 : this.machine.regs[reg];
    step(this.program, this.machine);

    if (reg !== undefined && this.machine.regs[reg] !== before) {
      const up = this.machine.regs[reg] > before;
      const axis = this.program.plot.indexOf(reg);
      if (axis === 0) this.stage.step(up ? "right" : "left");
      else if (axis === 1) this.stage.step(up ? "up" : "down");
      else this.stage.moveKnight(this.lanes.get(reg)!, before, this.machine.regs[reg]);
    }
    if (this.machine.halted) this.stage.checkmate();
    this.moveCounts.push(this.stage.moves.length);
  }

  runToEnd(maxSteps = 10_000_000) {
    while (!this.machine.halted && this.machine.steps < maxSteps) this.next();
  }
}
