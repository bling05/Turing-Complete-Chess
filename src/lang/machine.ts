export type Instr = (
  | { op: "inc" | "dec"; reg: string }
  | { op: "jz" | "jneg"; reg: string; target: number }
  | { op: "jmp"; target: number }
  | { op: "halt"; stalemate?: boolean; error?: string }
) & { line: number; operation?: number };

// A named piece of work, like "add b into a", and the registers it touches.
export type Operation = { label: string; regs: string[]; parent?: number };

// An array's slots are the registers name[0], name[1] and so on.
export type ArrayInfo = { name: string; size: number };

export const slot = (name: string, k: number) => `${name}[${k}]`;

export type Program = {
  instrs: Instr[];
  vars: string[];
  arrays?: ArrayInfo[];
  temps: string[];
  plot: string[];
  // The line of the plot statement, where a drawing of the path starts.
  plotLine?: number;
  operations?: Operation[];
  // dec stops at 0.
  unsigned?: boolean;
};

export type MachineState = {
  pc: number;
  regs: Record<string, number>;
  steps: number;
  halted: boolean;
  // The program ended with stalemate() rather than checkmate.
  stalemate?: boolean;
  // Why the program stopped early, like an index out of range. It ends in stalemate.
  error?: string;
};

export function initialState(program: Program): MachineState {
  const regs: Record<string, number> = {};
  for (const reg of [...program.vars, ...program.temps]) regs[reg] = 0;
  return { pc: 0, regs, steps: 0, halted: program.instrs.length === 0 };
}

export function step(program: Program, state: MachineState) {
  if (state.halted) return;
  const instr = program.instrs[state.pc];
  state.steps++;
  switch (instr.op) {
    case "inc":
      state.regs[instr.reg]++;
      state.pc++;
      break;
    case "dec":
      if (!program.unsigned || state.regs[instr.reg] > 0) state.regs[instr.reg]--;
      state.pc++;
      break;
    case "jz":
      state.pc = state.regs[instr.reg] === 0 ? instr.target : state.pc + 1;
      break;
    case "jneg":
      state.pc = state.regs[instr.reg] < 0 ? instr.target : state.pc + 1;
      break;
    case "jmp":
      state.pc = instr.target;
      break;
    case "halt":
      state.halted = true;
      state.stalemate = instr.stalemate;
      state.error = instr.error;
      break;
  }
  if (state.pc >= program.instrs.length) state.halted = true;
}

export function run(program: Program, maxSteps = 10_000_000): MachineState {
  const state = initialState(program);
  while (!state.halted && state.steps < maxSteps) step(program, state);
  return state;
}

export function formatProgram(program: Program): string[] {
  const targets = new Set(program.instrs.flatMap((i) => ("target" in i ? [i.target] : [])));
  return program.instrs.map((instr, index) => {
    const label = targets.has(index) ? `L${index}:` : "";
    const target = "target" in instr ? `L${instr.target}` : "";
    const name = instr.op === "halt" && instr.stalemate ? "STALEMATE" : instr.op.toUpperCase();
    const body = [name, "reg" in instr ? instr.reg : "", target].filter(Boolean).join(" ");
    return `${label.padEnd(7)}${body}`;
  });
}
