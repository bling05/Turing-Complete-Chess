import { compile } from "../lang/compile";
import { initialState, run, step, type MachineState, type Program } from "../lang/machine";
import { MachineStage } from "./machineStage";

export const PROBE_STEPS = 5_000_000;
export const MAX_MACHINE_PLIES = 5_000_000;

// A tower for one register. A register that goes below zero has two: one
// counts up from 0, the other counts down. At most one is off its dock.
export type Station = { reg: string; negative: boolean };
export type Layout = { stations: Station[]; highest: number[] };

// Puts registers that are used one after another close together, since the
// king walks between them. Swaps pairs while that shortens the total walk.
// The program's own variables keep the order they're first used in.
function arrange(order: string[], trips: Map<string, number>, named: Set<string>): string[] {
  const keepsOrder = (list: string[]) => {
    const mine = list.filter((reg) => named.has(reg));
    return mine.every((reg, i) => reg === order.filter((r) => named.has(r))[i]);
  };
  const cost = (list: string[]) => {
    let total = 0;
    for (const [pair, count] of trips) {
      const [a, b] = pair.split(" ");
      total += count * Math.abs(list.indexOf(a) - list.indexOf(b));
    }
    return total;
  };
  let best = [...order];
  let bestCost = cost(best);
  for (let improved = true; improved; ) {
    improved = false;
    for (let i = 0; i < best.length; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const trial = [...best];
        [trial[i], trial[j]] = [trial[j], trial[i]];
        const trialCost = cost(trial);
        if (trialCost < bestCost && keepsOrder(trial)) {
          best = trial;
          bestCost = trialCost;
          improved = true;
        }
      }
    }
  }
  return best;
}

// Runs the program once without the board: which registers it uses and in
// what order, which ones go below zero, and how high each tower must be.
export function layout(program: Program): Layout & { halted: boolean } {
  const state = initialState(program);
  const order: string[] = [];
  const high = new Map<string, number>();
  const low = new Map<string, number>();
  const trips = new Map<string, number>();
  let last: string | undefined;
  while (!state.halted && state.steps < PROBE_STEPS) {
    const instr = program.instrs[state.pc];
    step(program, state);
    if (!("reg" in instr)) continue;
    const reg = instr.reg;
    if (!high.has(reg)) {
      order.push(reg);
      high.set(reg, 0);
      low.set(reg, 0);
    }
    high.set(reg, Math.max(high.get(reg)!, state.regs[reg]));
    low.set(reg, Math.min(low.get(reg)!, state.regs[reg]));
    if (last !== undefined && last !== reg) {
      const pair = last < reg ? `${last} ${reg}` : `${reg} ${last}`;
      trips.set(pair, (trips.get(pair) ?? 0) + 1);
    }
    last = reg;
  }
  const stations: Station[] = [];
  const highest: number[] = [];
  for (const reg of arrange(order, trips, new Set(program.vars))) {
    stations.push({ reg, negative: false });
    highest.push(high.get(reg)!);
    if (low.get(reg)! < 0) {
      stations.push({ reg, negative: true });
      highest.push(-low.get(reg)!);
    }
  }
  return { stations, highest, halted: state.halted };
}

// Runs a compiled program one instruction at a time on a MachineStage. Every
// "is it zero?" and "is it below zero?" is answered by the board, and the
// answer picks the branch.
export class MachineRun {
  readonly machine: MachineState;
  readonly stage: MachineStage;
  readonly stations: Station[];
  private up = new Map<string, number>();
  private down = new Map<string, number>();
  readonly moveCounts: number[] = [0];
  private targets: Set<number>;

  constructor(
    readonly program: Program,
    verify = false,
    dry = false,
    plan: Layout = layout(program),
    withBishops = true,
  ) {
    this.stations = plan.stations;
    plan.stations.forEach(({ reg, negative }, i) => (negative ? this.down : this.up).set(reg, i));
    this.machine = initialState(program);
    this.targets = new Set(program.instrs.flatMap((i) => ("target" in i ? [i.target] : [])));
    this.stage = new MachineStage(plan.highest, verify, dry, withBishops);
  }

  get done() {
    return this.machine.halted;
  }

  // Registers in station order, each once.
  get order() {
    return [...this.up.keys()];
  }

  station(reg: string) {
    return this.up.get(reg);
  }

  negativeStation(reg: string) {
    return this.down.get(reg);
  }

  private isZero(reg: string) {
    if (!this.stage.test(this.up.get(reg)!)) return false;
    const down = this.down.get(reg);
    return down === undefined || this.stage.test(down);
  }

  // A register with no downward tower never goes below zero.
  private isNegative(reg: string) {
    const down = this.down.get(reg);
    return down !== undefined && !this.stage.test(down);
  }

  next() {
    const { machine, program, stage } = this;
    if (machine.halted) return;
    const instr = program.instrs[machine.pc];
    if (instr.op === "jz" || instr.op === "jneg") {
      const yes = instr.op === "jz" ? this.isZero(instr.reg) : this.isNegative(instr.reg);
      machine.steps++;
      machine.pc = yes ? instr.target : machine.pc + 1;
      if (machine.pc >= program.instrs.length) machine.halted = true;
    } else if (instr.op === "inc" || instr.op === "dec") {
      // A run of the same step, like the 84 steps of `a = 84`, is one slide.
      const { op, reg } = instr;
      do step(program, machine);
      while (!machine.halted && !this.targets.has(machine.pc) && program.instrs[machine.pc].op === op && (program.instrs[machine.pc] as { reg?: string }).reg === reg);
      const after = machine.regs[reg];
      const up = this.up.get(reg)!;
      const down = this.down.get(reg);
      if (after < 0) {
        stage.slide(up, 0);
        stage.slide(down!, -after);
      } else {
        if (down !== undefined) stage.slide(down, 0);
        stage.slide(up, after);
      }
    } else {
      step(program, machine);
    }
    if (machine.halted) {
      if (machine.stalemate) stage.stalemate();
      else stage.halt();
    }
    this.moveCounts.push(stage.plies);
  }

  runToEnd(maxSteps = 10_000_000) {
    while (!this.machine.halted && this.machine.steps < maxSteps) this.next();
  }
}

type MachineCheck = { program?: Program; plies: number; height: number; reason?: string };

// How many moves the board will take, counted without a board.
function countPlies(program: Program, plan: Layout) {
  const dry = new MachineRun(program, false, true, plan);
  dry.runToEnd(PROBE_STEPS);
  return dry.stage.plies;
}

// Uses the "stop at 0" version of the code when it gives the same answers,
// since it needs no downward towers and runs shorter. Otherwise uses the
// normal code. Offered when the run fits the move limit.
export function machineProgram(source: string): MachineCheck {
  const signed = run(compile(source), PROBE_STEPS);
  if (!signed.halted) return { plies: 0, height: 0, reason: "the program doesn't finish" };
  const unsigned = compile(source, { shadows: false, unsigned: true });
  const result = run(unsigned, PROBE_STEPS);
  const same = result.halted && result.stalemate === signed.stalemate && unsigned.vars.every((name) => result.regs[name] === signed.regs[name]);
  const program = same ? unsigned : compile(source, { shadows: false });
  const plan = layout(program);
  if (!plan.halted) return { plies: 0, height: 0, reason: "the program doesn't finish" };
  const plies = countPlies(program, plan);
  const height = plan.highest.reduce((sum, high) => sum + high, 0);
  if (plies > MAX_MACHINE_PLIES) return { plies, height, reason: "the run is too long" };
  return { program, plies, height };
}
