import { compile } from "../lang/compile";
import { initialState, run, step, type MachineState, type Program } from "../lang/machine";
import { MachineStage, stationX } from "./machineStage";

const PROBE_STEPS = 5_000_000;
export const MAX_MACHINE_PLIES = 3_000_000;

type Survey = { order: string[]; highest: number[]; plies: number; halted: boolean; regs: Record<string, number> };

// Runs the program once without the board: the registers in order of first
// use, the highest value each reaches, and how many moves the board will take.
function survey(program: Program): Survey {
  const state = initialState(program);
  const order: string[] = [];
  const highest: number[] = [];
  const station = new Map<string, number>();
  const stationOf = (reg: string) => {
    if (!station.has(reg)) {
      station.set(reg, order.length);
      order.push(reg);
      highest.push(0);
    }
    return station.get(reg)!;
  };

  // A dry copy of the stage's bookkeeping: the pocket and which square the king is on.
  let plies = 0;
  let pocket = 0;
  let left = true;
  const side = (wantLeft: boolean) => {
    if (left !== wantLeft) {
      plies += 2;
      left = wantLeft;
    }
  };
  const walkTo = (target: number) => {
    while (pocket !== target) {
      side(pocket < target);
      plies += 6;
      pocket += pocket < target ? 2 : -2;
      left = !left;
    }
  };

  while (!state.halted && state.steps < PROBE_STEPS) {
    const instr = program.instrs[state.pc];
    if (instr.op === "inc" || instr.op === "dec" || instr.op === "jz") {
      const s = stationOf(instr.reg);
      const before = state.regs[instr.reg];
      if (instr.op === "jz") {
        walkTo(stationX(s));
        side(true);
        plies += 12;
        if (before === 0) pocket -= 2;
      } else {
        step(program, state);
        if (state.regs[instr.reg] !== before) {
          walkTo(stationX(s));
          plies += 2;
          left = !left;
          highest[s] = Math.max(highest[s], state.regs[instr.reg]);
        }
        continue;
      }
    }
    step(program, state);
  }
  side(true);
  plies += 3;
  return { order, highest, plies, halted: state.halted, regs: state.regs };
}

// Runs a compiled program one instruction at a time on a MachineStage. Every
// "is it zero?" is answered by the board, and the answer picks the branch.
export class MachineRun {
  readonly machine: MachineState;
  readonly stage: MachineStage;
  readonly order: string[];
  private stations = new Map<string, number>();
  readonly moveCounts: number[] = [0];

  constructor(
    readonly program: Program,
    verify = false,
  ) {
    const { order, highest } = survey(program);
    this.order = order;
    order.forEach((reg, i) => this.stations.set(reg, i));
    this.machine = initialState(program);
    this.stage = new MachineStage(highest, verify);
  }

  get done() {
    return this.machine.halted;
  }

  station(reg: string) {
    return this.stations.get(reg);
  }

  next() {
    const { machine, program, stage } = this;
    if (machine.halted) return;
    const instr = program.instrs[machine.pc];
    if (instr.op === "jz") {
      const zero = stage.test(this.stations.get(instr.reg)!);
      machine.steps++;
      machine.pc = zero ? instr.target : machine.pc + 1;
      if (machine.pc >= program.instrs.length) machine.halted = true;
    } else {
      const before = "reg" in instr ? machine.regs[instr.reg] : 0;
      step(program, machine);
      if ("reg" in instr && machine.regs[instr.reg] !== before) {
        stage.step(this.stations.get(instr.reg)!, machine.regs[instr.reg] > before ? 1 : -1);
      }
    }
    if (machine.halted) stage.halt();
    this.moveCounts.push(stage.moves.length);
  }

  runToEnd(maxSteps = 10_000_000) {
    while (!this.machine.halted && this.machine.steps < maxSteps) this.next();
  }
}

export type MachineCheck = { program?: Program; plies: number; reason?: string };

// The machine view works with values 0 and up. It is offered when the
// "stop at 0" version of the program ends with the same variables as the
// normal one, and the run fits the move limit.
export function machineProgram(source: string): MachineCheck {
  const signed = run(compile(source), PROBE_STEPS);
  if (!signed.halted) return { plies: 0, reason: "the program doesn't finish" };
  const program = compile(source, { shadows: false, unsigned: true });
  const result = survey(program);
  if (!result.halted || program.vars.some((name) => result.regs[name] !== signed.regs[name])) {
    return { plies: result.plies, reason: "it needs numbers below zero" };
  }
  if (result.plies > MAX_MACHINE_PLIES) return { plies: result.plies, reason: "the run is too long" };
  return { program, plies: result.plies };
}
