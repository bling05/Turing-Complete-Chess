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
    const value = run.machine.regs[reg];
    const down = run.negativeStation(reg);
    const queens: [number, number][] = [[run.station(reg)!, Math.max(value, 0)]];
    if (down !== undefined) queens.push([down, Math.max(-value, 0)]);
    else expect(value).toBeGreaterThanOrEqual(0);
    for (const [station, height] of queens) {
      const queen = run.stage.queenSquare(station, height);
      expect(run.stage.board.get(queen.x, queen.y)).toEqual({ color: "w", kind: "q" });
    }
  }
  expect(status(run.stage.board, "b")).toBe(run.machine.stalemate ? "stalemate" : "checkmate");
}

describe("programs on the machine", () => {
  it("is offered for the logic examples", () => {
    const offered = examples.filter((e) => machineProgram(e.source).program).map((e) => e.id);
    expect(offered).toEqual(examples.map((e) => e.id));
    expect(examples.filter((e) => e.views.includes("machine")).map((e) => e.id)).toEqual(offered);
    for (const e of examples) expect(e.views).toContain(e.opens);
  });

  it.each(examples.filter((e) => machineProgram(e.source).program).map((e) => [e.id, e.source]))(
    "%s plays with every move checked",
    (_, source) => {
      const run = playMachine(source);
      checkEnd(run);
      expect(run.stage.moves.length).toBe(machineProgram(source).plies);
      expect(run.stage.plies).toBe(run.stage.moves.length);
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

  it("uses downward towers for numbers below zero", () => {
    const sources = [
      "x = 2\ny = 1\nx -= 5\ny -= 3\nz = x * y\nx += z",
      "x = 0\nk = -3\nwhile k < 0:\n    k += 1\n    x -= 1\nif x < -2:\n    x = 7",
    ];
    for (const source of sources) {
      const run = playMachine(source);
      expect(run.stations.some((s) => s.negative)).toBe(true);
      expect(run.program.instrs.some((i) => i.op === "jneg")).toBe(true);
      checkEnd(run);
    }
  });

  it("slides a queen once for a constant", () => {
    const run = playMachine("a = 40\nb = 3\na -= 50\na += 15\nwhile b > 0:\n    b -= 1\n    a -= 1");
    expect(run.machine.regs.a).toBe(2);
    const { gadgets, plies } = run.stage;
    const sliding = gadgets.reduce((sum, g, i) => sum + (g.kind === "step" ? (gadgets[i + 1]?.start ?? plies) - g.start : 0), 0);
    expect(sliding).toBeLessThan(40);
    checkEnd(run);
  });

  it("ends in stalemate when the program says so", () => {
    for (const [n, ending] of [[21, "checkmate"], [20, "stalemate"]] as const) {
      const run = playMachine(`n = ${n}\nwhile n >= 3:\n    n -= 3\nif n == 0:\n    checkmate()\nelse:\n    stalemate()`);
      expect(status(run.stage.board, "b")).toBe(ending);
      checkEnd(run);
    }
  });
});

describe("machine timeline", () => {
  it("steps the shared board forward and back to any move", async () => {
    const { Timeline } = await import("./timeline");
    const source = examples.find((e) => e.id === "divisible-by-3")!.source;
    const timeline = new Timeline(machineProgram(source).program!, "machine");
    while (!timeline.finished) timeline.extend(50);
    const total = timeline.moves.length;
    const replay = (ply: number) => {
      const board = new MachineRun(timeline.program).stage.board;
      for (let i = 0; i < ply; i++) board.move(timeline.moves.at(i));
      return board;
    };
    for (const ply of [0, 5, 4000, 3990, 12000, 1, total, total - 3]) {
      const board = timeline.boardAt(ply);
      expect(board.pieces().sort((a, b) => a.x - b.x || a.y - b.y)).toEqual(replay(ply).pieces().sort((a, b) => a.x - b.x || a.y - b.y));
    }
    const at = timeline.boardAt(100).kings.b!.x;
    expect(timeline.peek(total, (b) => status(b, "b"))).toBe("checkmate");
    expect(timeline.boardAt(100).kings.b!.x).toBe(at);
  });
});
