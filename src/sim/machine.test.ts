import { describe, expect, it } from "vitest";
import { status } from "../chess/rules";
import { examples } from "../examples";
import { MachineRun, machineProgram } from "./machineRun";
import { MachineStage } from "./machineStage";

describe("machine stage", () => {
  it.each([0, 1, 2, 3, 4, 5, 6, 7])("tests value %i at a station between two others", (value) => {
    const stage = new MachineStage([8, 8, 8], true);
    for (let i = 0; i < value; i++) stage.step(1, 1);
    expect(stage.test(1)).toBe(value === 0);
    expect(stage.test(1)).toBe(value === 0);
    expect(stage.test(0)).toBe(true);
    expect(stage.test(2)).toBe(true);
    expect(stage.test(1)).toBe(value === 0);
    for (let i = 0; i < value; i++) stage.step(1, -1);
    expect(stage.test(1)).toBe(true);
    stage.halt();
    expect(status(stage.board, "b")).toBe("checkmate");
  });

  it("walks left and right past stations with any values", () => {
    const stage = new MachineStage([3, 0, 5, 2], true);
    for (let i = 0; i < 3; i++) stage.step(0, 1);
    for (let i = 0; i < 5; i++) stage.step(2, 1);
    stage.step(3, 1);
    stage.walkTo(0);
    stage.walkTo(3);
    stage.step(0, -1);
    stage.test(3);
    stage.walkTo(1);
    expect(stage.test(1)).toBe(true);
    expect(stage.test(2)).toBe(false);
    stage.halt();
    expect(status(stage.board, "b")).toBe("checkmate");
  });

  it("halts at every station", () => {
    for (let station = 0; station < 3; station++) {
      const stage = new MachineStage([1, 1, 1], true);
      stage.step(station, 1);
      stage.test(station);
      stage.halt();
      expect(status(stage.board, "b")).toBe("checkmate");
    }
  });

  it("catches a broken position", () => {
    const stage = new MachineStage([2], true);
    stage.board.set(-1, 3, undefined);
    stage.step(0, 1);
    expect(() => stage.test(0)).toThrow();
  });
});

function playMachine(source: string) {
  const { program } = machineProgram(source);
  const run = new MachineRun(program!, true);
  run.runToEnd();
  return run;
}

function checkEnd(run: MachineRun) {
  for (const reg of run.order) {
    const station = run.station(reg)!;
    const queen = run.stage.queenSquare(station, run.machine.regs[reg]);
    expect(run.stage.board.get(queen.x, queen.y)).toEqual({ color: "w", kind: "q" });
  }
  expect(status(run.stage.board, "b")).toBe("checkmate");
}

describe("programs on the machine", () => {
  it("is offered for the logic examples", () => {
    const offered = examples.filter((e) => machineProgram(e.source).program).map((e) => e.id);
    expect(offered).toEqual(["addition", "doubling", "divisible-by-3", "golden-ratio", "gcd"]);
  });

  it.each(examples.filter((e) => machineProgram(e.source).program).map((e) => [e.id, e.source]))(
    "%s plays with every move checked",
    (_, source) => {
      const run = playMachine(source);
      checkEnd(run);
      expect(run.stage.moves.length).toBe(machineProgram(source).plies);
    },
    120_000,
  );

  it("plays random small programs with every move checked", () => {
    const sources = [
      "a = 3\nb = 2\nwhile a > 0:\n    a -= 1\n    b += 2\nwhile b > 3:\n    b -= 1\n    a += 1",
      "x = 0\ny = 0\nfor i in range(3):\n    x += 2\n    y += 1\n    if x > 3:\n        x -= 3",
      "p = 5\nq = p * 2\nq = q // 3\np = p % 3",
      "a = 7\nb = 3\nc = a * b\nif c >= 21 and a != b:\n    c = c - a - b",
    ];
    for (const source of sources) checkEnd(playMachine(source));
  });
});
