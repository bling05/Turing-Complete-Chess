import { expect, test } from "vitest";
import type { Board } from "../chess/board";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import { MachineRun, machineProgram } from "../sim/machineRun";
import { ProgramRun, storedReason } from "../sim/programRun";
import { Run } from "../sim/run";
import { graphRole, machineRole, type Role } from "./pieceRoles";

const STEPS = 60;

// Fails if any piece has no description.
function checkAll(board: Board, role: (square: { x: number; y: number }) => Role | undefined) {
  for (const { x, y, piece } of board.pieces()) {
    expect(role({ x, y }), `${piece.color}${piece.kind} at ${x},${y}`).toBeDefined();
  }
}

for (const { id, source } of examples) {
  test(`every piece in ${id} has a job`, () => {
    const graph = new Run(compile(source));
    for (let i = 0; i < STEPS; i++) {
      checkAll(graph.stage.board, (s) => graphRole(graph, graph.stage.board, s));
      graph.next();
    }
    const { program } = machineProgram(source);
    if (!program) return;
    const runs = [new MachineRun(program), ...(storedReason(program) ? [] : [new ProgramRun(program)])];
    for (const run of runs) {
      for (let i = 0; i < STEPS; i++) {
        checkAll(run.stage.board, (s) => machineRole(run, run.stage.board, s));
        run.next();
      }
    }
  }, 60_000);
}

test("values and endings are described", () => {
  const source = "a = 3\nb = 2\nc = -4\nplot(a, b)\n";
  const graph = new Run(compile(source));
  graph.runToEnd();
  const knights = graph.stage.board.pieces("w").filter((p) => p.piece.kind === "n").map((p) => graphRole(graph, graph.stage.board, p)!.title);
  expect(knights).toContain("var value: c = -4");
  expect(graphRole(graph, graph.stage.board, graph.stage.board.kings.b!)!.title).toBe("var values: a = 3, b = 2");

  for (const ending of ["", "stalemate()\n"]) {
    const { program } = machineProgram("a = 3\nb = 2\n" + ending);
    for (const run of [new MachineRun(program!), new ProgramRun(program!)]) {
      run.runToEnd();
      checkAll(run.stage.board, (s) => machineRole(run, run.stage.board, s));
    }
  }
});
