import { compile } from "../lang/compile";
import { LangError } from "../lang/lexer";
import type { Program } from "../lang/machine";
import { isRaw, parseRaw } from "../lang/raw";
import { machineProgram } from "./machineRun";

// `reason` says why there is no machine program. `height` is all its towers added up.
export type Checked = { source: string; program: Program; machine?: Program; reason?: string; height: number };
export type Failed = { source: string; error: string; line: number };

export function check(source: string): Checked | Failed {
  try {
    if (isRaw(source)) return { source, program: parseRaw(source), height: 0 };
    const program = compile(source);
    const { program: machine, reason, height } = machineProgram(source);
    return { source, program, machine, reason, height };
  } catch (error) {
    if (!(error instanceof LangError)) throw error;
    return { source, error: `Line ${error.line}: ${error.message}`, line: error.line };
  }
}
