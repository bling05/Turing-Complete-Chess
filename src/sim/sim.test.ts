import { describe, expect, it } from "vitest";
import { status } from "../chess/rules";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import { initialState, step } from "../lang/machine";
import { Run } from "./run";
import { laneSquare, Stage, UNIT, type Step } from "./stage";

describe("stage", () => {
  it.each<Step[]>([["right"], ["up"], ["right", "left"], ["up", "down"], ["right", "up", "left", "down"], ["up", "up", "right", "right", "down", "left"]])(
    "every Black move is forced: %s",
    (...steps) => {
      const stage = new Stage(1, true);
      for (const step of steps) stage.step(step);
      stage.moveKnight(0, 0, 1);
      stage.moveKnight(0, 1, 2);
      stage.checkmate();
      expect(status(stage.board, "b")).toBe("checkmate");
    },
  );

  it("knights hop one knight move per step", () => {
    for (let v = -5; v < 5; v++) {
      const a = laneSquare(3, v);
      const b = laneSquare(3, v + 1);
      expect(Math.abs(a.x - b.x) * Math.abs(a.y - b.y)).toBe(2);
    }
  });
});

function play(source: string, verify: boolean) {
  const program = compile(source);
  const run = new Run(program, verify);
  run.runToEnd();
  return { program, run };
}

describe("programs on the board", () => {
  for (const example of examples.filter((e) => e.views.includes("graph"))) {
    it(example.title, () => {
      const { program, run } = play(example.source, true);
      const [xName, yName] = program.plot;
      const king = run.stage.board.kings.b!;
      expect(Math.floor(king.x / UNIT)).toBe(run.machine.regs[xName]);
      expect(Math.floor(king.y / UNIT)).toBe(yName ? run.machine.regs[yName] : 0);
      expect(status(run.stage.board, "b")).toBe("checkmate");
    }, 300_000);
  }

  it.each([
    "x = 2\ny = 1\nplot(x, y)\nx -= 5\ny -= 3\nz = x * y\nx += z",
    "x = 0\ny = 0\nk = -3\nplot(x, y)\nwhile k < 0:\n    k += 1\n    x -= 1\n    y = x // 2",
  ])("goes below zero: %s", (source) => {
    const { program, run } = play(source, true);
    const [xName, yName] = program.plot;
    const king = run.stage.board.kings.b!;
    expect(Math.floor(king.x / UNIT)).toBe(run.machine.regs[xName]);
    expect(Math.floor(king.y / UNIT)).toBe(run.machine.regs[yName]);
    expect(status(run.stage.board, "b")).toBe("checkmate");
  });

  it("never moves the king just to read a plotted variable", () => {
    const program = compile("a = 1\nb = 1\nplot(a, b)\nfor i in range(8):\n    a += b\n    b += a");
    const state = initialState(program);
    let previous = { ...state.regs };
    while (!state.halted) {
      step(program, state);
      for (const name of program.plot) expect(state.regs[name]).toBeGreaterThanOrEqual(previous[name]);
      previous = { ...state.regs };
    }
  });

  it("ends in stalemate when the program says so", () => {
    for (const [n, ending] of [[9, "checkmate"], [10, "stalemate"]] as const) {
      const { run } = play(`n = ${n}\nwhile n >= 3:\n    n -= 3\nif n == 0:\n    checkmate()\nelse:\n    stalemate()`, true);
      expect(status(run.stage.board, "b")).toBe(ending);
    }
  });

  it("catches a broken position", () => {
    const stage = new Stage(0, true);
    stage.board.set(-4, -1, undefined);
    expect(() => stage.step("right")).toThrow();
  });

  it("plays random small programs with every move checked", () => {
    const sources = [
      "a = 3\nb = 2\nwhile a > 0:\n    a -= 1\n    b += 2\nwhile b > 3:\n    b -= 1\n    a += 1",
      "x = 0\ny = 0\nfor i in range(3):\n    x += 2\n    y += 1\n    if x > 3:\n        x -= 3",
      "p = 5\nq = p * 2\nplot(q, p)\nq = q // 3\np = p % 3",
    ];
    for (const source of sources) {
      const { program, run } = play(source, true);
      const king = run.stage.board.kings.b!;
      expect(Math.floor(king.x / UNIT)).toBe(run.machine.regs[program.plot[0]]);
      expect(status(run.stage.board, "b")).toBe("checkmate");
    }
  });
});

describe("timeline", () => {
  it("rebuilds the board at any move", async () => {
    const { Timeline } = await import("./timeline");
    const timeline = new Timeline(compile(examples.find((e) => e.id === "gcd")!.source));
    while (!timeline.finished) timeline.extend(50);
    const total = timeline.moves.length;
    expect(timeline.trailX.length).toBe(total + 1);
    for (const ply of [0, 1, 1023, 1024, 1025, 5000, total]) {
      const board = timeline.boardAt(ply);
      expect(board.kings.b).toEqual({ x: timeline.trailX.at(ply), y: timeline.trailY.at(ply) });
    }
    expect(status(timeline.boardAt(total), "b")).toBe("checkmate");
    const last = timeline.run.moveCounts.length - 1;
    expect(timeline.stepAt(total)).toBe(last);
    expect(timeline.run.moveCounts[timeline.stepAt(0)]).toBeGreaterThan(0);
  });
});
