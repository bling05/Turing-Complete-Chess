import { compile } from "../lang/compile";
import { LangError } from "../lang/lexer";
import { initialState, run, slot, step, type MachineState, type Program } from "../lang/machine";
import { isRaw } from "../lang/raw";
import { check } from "../sim/check";
import { MachineRun } from "../sim/machineRun";
import { ProgramRun } from "../sim/programRun";
import type { Challenge, Inputs } from ".";

const MAX_STEPS = 5_000_000;
const MIN_SIDE = 5;

export type Result = { passed: boolean; message: string; moves?: number };

const fail = (message: string): Result => ({ passed: false, message });
const show = (value: number | number[]) => (Array.isArray(value) ? `[${value.join(", ")}]` : String(value));
const format = (n: number) => n.toLocaleString("en-US");

// Puts other values in the program's input lines, or says which line is missing.
function withInputs(source: string, inputs: Inputs): { source: string } | { missing: string } {
  for (const [name, value] of Object.entries(inputs)) {
    const line = new RegExp(`^${name}[ \\t]*=[ \\t]*(\\d+|\\[[\\d, \\t]*\\])[ \\t]*(#.*)?\\r?$`, "m");
    if (!line.test(source)) return { missing: `${name} = ${show(value)}` };
    source = source.replace(line, `${name} = ${show(value)}`);
  }
  return { source };
}

function readValue(program: Program, state: MachineState, name: string): number | number[] | undefined {
  const array = program.arrays?.find((a) => a.name === name);
  if (array) return Array.from({ length: array.size }, (_, k) => state.regs[slot(name, k)]);
  return program.vars.includes(name) ? state.regs[name] : undefined;
}

// What's wrong with the king's path, if it isn't the outline of a square.
function squareProblem(program: Program): string | undefined {
  const [xName, yName = xName] = program.plot;
  const state = initialState(program);
  const cells = new Map<string, [number, number]>();
  const add = () => {
    const at: [number, number] = [state.regs[xName], state.regs[yName]];
    cells.set(at.join(), at);
  };
  let drawing = program.plotLine === undefined;
  while (!state.halted && state.steps < MAX_STEPS) {
    drawing ||= program.instrs[state.pc].line > program.plotLine!;
    if (drawing) add();
    step(program, state);
  }
  const xs = [...cells.values()].map(([x]) => x);
  const ys = [...cells.values()].map(([, y]) => y);
  const [left, right, bottom, top] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [wide, tall] = [right - left, top - bottom];
  if (wide !== tall) return `The path is ${wide} wide and ${tall} tall, so it isn't a square.`;
  if (!(wide >= MIN_SIDE)) return `Each side needs at least ${MIN_SIDE} steps.`;
  if ([...cells.values()].some(([x, y]) => x > left && x < right && y > bottom && y < top)) return "The path cuts through the middle of the square.";
  return cells.size === 4 * wide ? undefined : "The outline has a gap.";
}

// The moves the Playground's Machine view would take.
function countMoves(source: string): number | undefined {
  const checked = check(source);
  if (!("program" in checked) || !checked.machine) return undefined;
  const dry = checked.storedReason ? new MachineRun(checked.machine, false, true) : new ProgramRun(checked.machine, false, true);
  dry.runToEnd();
  return dry.stage.plies;
}

function runCase(challenge: Challenge, source: string, inputs: Inputs): string | undefined {
  const names = Object.entries(inputs).map(([name, value]) => `${name} = ${show(value)}`);
  const when = names.length ? `With ${names.join(" and ")}, ` : "";
  const sentence = (text: string) => (when ? when + text : text[0].toUpperCase() + text.slice(1));

  const program = compile(source);
  const state = run(program, MAX_STEPS);
  if (!state.halted) return sentence("the program didn't finish.");
  if (state.error) return sentence(`the program stopped: ${state.error}.`);

  const expected = challenge.expect?.(inputs) ?? {};
  if (typeof expected === "string") {
    const ending = state.stalemate ? "stalemate" : "checkmate";
    return ending === expected ? undefined : sentence(`it ended in ${ending}, not ${expected}.`);
  }
  for (const [name, value] of Object.entries(expected)) {
    const actual = readValue(program, state, name);
    if (actual === undefined) return `There's no variable called ${name}.`;
    if (show(actual) !== show(value)) return `${when}${name} ended as ${show(actual)}, not ${show(value)}.`;
  }
  return undefined;
}

export function checkChallenge(challenge: Challenge, source: string): Result {
  try {
    if (isRaw(source)) return fail("Challenges need Python-style code.");
    const program = compile(source);
    for (const inputs of challenge.inputs) {
      const ready = withInputs(source, inputs);
      if ("missing" in ready) return fail(`Keep a line like ${ready.missing} at the start, since the check tries other values there.`);
      const problem = runCase(challenge, ready.source, inputs);
      if (problem) return fail(problem);
    }
    const broken = challenge.rule?.(source, program) ?? (challenge.square ? squareProblem(program) : undefined);
    if (broken) return fail(broken);

    if (challenge.maxMoves === undefined) return { passed: true, message: "Solved." };
    const first = withInputs(source, challenge.inputs[0]);
    const moves = "source" in first ? countMoves(first.source) : undefined;
    if (moves === undefined) return fail("It works, but the run is too long for the Machine view.");
    if (moves > challenge.maxMoves) return { passed: false, message: `It works in ${format(moves)} moves. Get it under ${format(challenge.maxMoves + 1)}.`, moves };
    return { passed: true, message: `Solved in ${format(moves)} moves.`, moves };
  } catch (error) {
    if (error instanceof LangError) return fail(`Line ${error.line}: ${error.message}`);
    throw error;
  }
}
