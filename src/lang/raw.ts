import { LangError } from "./lexer";
import type { Instr, Program } from "./machine";

const ARGS: Record<string, string[]> = {
  inc: ["register"],
  dec: ["register"],
  jz: ["register", "label"],
  jneg: ["register", "label"],
  jmp: ["label"],
  halt: [],
  stalemate: [],
};
// Array items are registers like a[3].
const NAME = /^[A-Za-z_][\w'[\]]*$/;
const RAW_LINE = /^([\w']+:\s*)?(inc|dec|jz|jneg|jmp|halt|stalemate|plot)(\s+[\w'[\]]+)*$/i;

const code = (text: string) => text.replace(/#.*/, "").trim();

// Raw code is recognized by its first line.
export function isRaw(source: string): boolean {
  const first = source.split(/\r?\n/).map(code).find(Boolean);
  return first !== undefined && RAW_LINE.test(first);
}

// Reads counter-machine code like the Playground's raw listing:
// INC a, DEC a, JZ a L7, JNEG a L7, JMP L0, HALT, STALEMATE, and labels like "L7:".
// PLOT a b picks the king's registers.
export function parseRaw(source: string): Program {
  const labels = new Map<string, number>();
  const pending: { op: string; args: string[]; line: number }[] = [];
  let plot: string[] | undefined;
  let plotLine = 0;
  let line = 0;

  for (const text of source.split(/\r?\n/)) {
    line++;
    let rest = code(text);
    const labelled = rest.match(/^([\w']+):\s*(.*)$/);
    if (labelled) {
      if (labels.has(labelled[1])) throw new LangError(line, `the label ${labelled[1]} is used twice`);
      labels.set(labelled[1], pending.length);
      rest = labelled[2];
    }
    if (!rest) continue;
    const [word, ...args] = rest.split(/\s+/);
    const op = word.toLowerCase();
    for (const arg of args) if (!NAME.test(arg)) throw new LangError(line, `"${arg}" isn't a valid name`);
    if (op === "plot") {
      if (args.length < 1 || args.length > 2) throw new LangError(line, "PLOT needs one or two registers, like PLOT a b");
      plot = args;
      plotLine = line;
      continue;
    }
    const expected = ARGS[op];
    if (!expected) throw new LangError(line, `"${word}" isn't an instruction; use INC, DEC, JZ, JNEG, JMP, HALT or STALEMATE`);
    if (args.length !== expected.length) {
      const example = [op.toUpperCase(), ...expected.map((kind) => (kind === "register" ? "a" : "L0"))].join(" ");
      throw new LangError(line, `${op.toUpperCase()} needs ${expected.length ? "a " + expected.join(" and a ") : "nothing after it"}, like ${example}`);
    }
    pending.push({ op, args, line });
  }

  const vars: string[] = [];
  const target = (name: string, at: number) => {
    const pos = labels.get(name);
    if (pos === undefined) throw new LangError(at, `there's no label called ${name}`);
    return pos;
  };
  const instrs: Instr[] = pending.map(({ op, args, line }) => {
    if (ARGS[op][0] === "register" && !vars.includes(args[0])) vars.push(args[0]);
    switch (op) {
      case "inc":
      case "dec":
        return { op, reg: args[0], line };
      case "jz":
      case "jneg":
        return { op, reg: args[0], target: target(args[1], line), line };
      case "jmp":
        return { op: "jmp", target: target(args[0], line), line };
      case "stalemate":
        return { op: "halt", stalemate: true, line };
      default:
        return { op: "halt", line };
    }
  });
  instrs.push({ op: "halt", line });

  for (const name of plot ?? []) {
    if (!vars.includes(name)) throw new LangError(plotLine, `${name} is never used, so it can't be plotted`);
  }
  // A listing copied from compiled code also holds helper registers; prefer the user's own.
  const own = vars.filter((name) => !name.startsWith("_") && !name.endsWith("'"));
  return { instrs, vars, temps: [], plot: plot ?? (own.length ? own : vars).slice(0, 2) };
}
