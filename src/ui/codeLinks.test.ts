import { expect, test } from "vitest";
import { compile } from "../lang/compile";
import { machineProgram, MachineRun } from "../sim/machineRun";
import { CARD_ROW, ProgramRun, roomX } from "../sim/programRun";
import { Run } from "../sim/run";
import { linesAt, linkedOutlines } from "./codeLinks";

const source = `a = 5
b = 3
while a > 0:
    a -= 1
    b += 1
`;

test("steps and lines point at each other", () => {
  const run = new ProgramRun(machineProgram(source).program!);
  const { board } = run.stage;
  for (const line of [1, 2, 3, 4, 5]) {
    const boxes = linkedOutlines(run, board, line);
    expect(boxes.length).toBeGreaterThan(0);
    for (const { minX, minY } of boxes) expect(linesAt(run, { x: minX, y: minY })).toContain(line);
  }
  expect(linesAt(run, { x: 0, y: 0 })).toEqual([]);
  expect(linesAt(run, { x: roomX(run.stations.length, run.cards.length + 1), y: CARD_ROW })).toEqual([]);
});

test("boards without steps light up the line's variables", () => {
  const machine = new MachineRun(machineProgram(source).program!);
  expect(linkedOutlines(machine, machine.stage.board, 5)).toHaveLength(1);
  const graph = new Run(compile(source));
  expect(linkedOutlines(graph, graph.stage.board, 1)).toHaveLength(1);
});
