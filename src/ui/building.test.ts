import { expect, test } from "vitest";
import type { Piece, Square } from "../chess/board";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import { machineProgram, MachineRun } from "../sim/machineRun";
import { ProgramRun } from "../sim/programRun";
import { Run } from "../sim/run";
import { assembleAnimation, buildAnimation, moverAt, type Build, type Position } from "./building";

const position = (source: string, steps = 0): Position => {
  const run = new MachineRun(machineProgram(source).program!);
  for (let i = 0; i < steps; i++) run.next();
  return { run, board: run.stage.board };
};
const key = ({ x, y }: Square, piece: Piece) => `${piece.color}${piece.kind} ${x},${y}`;
const pieces = (board: Position["board"]) => board.pieces().map((p) => key(p, p.piece));

// The pieces on the board after the animation, starting from `before`.
function after(before: string[], build: Build | undefined) {
  const left = new Set(before);
  for (const m of build?.movers ?? []) if (m.fade !== "in") expect(left.delete(key(m.path[0], m.piece))).toBe(true);
  for (const m of build?.movers ?? []) if (m.fade !== "out") left.add(key(m.path.at(-1)!, m.piece));
  return [...left].sort();
}

const programs = [
  "a = 3\nplot(a, a)",
  "a = 30\nplot(a, a)",
  "a = 3\nb = 5\na += b\nplot(a, b)",
  "c = 4\na = 3\nb = 5\na += b\nplot(a, b)",
  "a = 2\na -= 5\nplot(a, a)",
];

test("the old pieces turn into exactly the new ones", () => {
  for (const before of programs) {
    for (const source of programs) {
      for (const steps of [0, 4, 1000]) {
        const old = position(before, steps);
        const next = position(source);
        const build = buildAnimation(old, next, 0);
        expect(after(build?.tiles ? [] : pieces(old.board), build)).toEqual(pieces(next.board).sort());
      }
    }
  }
});

test("the program's rooms turn into the new ones", () => {
  const both = (source: string): Position[] => {
    const run = new ProgramRun(machineProgram(source).program!);
    return [position(source), { run, board: run.stage.board }];
  };
  for (const before of programs.slice(0, 4).flatMap(both)) {
    for (const next of programs.slice(0, 4).flatMap(both)) {
      const build = buildAnimation(before, next, 0);
      expect(after(build?.tiles ? [] : pieces(before.board), build)).toEqual(pieces(next.board).sort());
      for (const m of build?.movers ?? []) expect(m.path.length).toBeGreaterThan(1);
    }
  }
});

test("assembling brings in every piece, each by its own kind of move", () => {
  for (const { source } of examples.slice(0, 4)) {
    const machine = position(source);
    const graph = new Run(compile(source)).stage.board;
    for (const [board, build] of [
      [machine.board, assembleAnimation(machine.board, 0, machine.run)],
      [graph, assembleAnimation(graph, 0)],
    ] as const) {
      expect(after([], build)).toEqual(pieces(board).sort());
      for (const { piece, path } of build!.movers) {
        for (let i = 1; i < path.length; i++) {
          const dx = Math.abs(path[i].x - path[i - 1].x);
          const dy = Math.abs(path[i].y - path[i - 1].y);
          const line = dx === 0 || dy === 0;
          const diagonal = dx === dy;
          const ok = { n: dx * dy === 2, q: line || diagonal, r: line, b: diagonal, k: Math.max(dx, dy) === 1, p: dx === 0 && path[i].y > path[i - 1].y };
          expect(ok[piece.kind]).toBe(true);
          if (i < path.length - 1) expect(board.get(path[i].x, path[i].y)).toBeUndefined();
        }
      }
    }
  }
});

test("a new variable's knights come from both sides and its queen makes several moves", () => {
  const build = buildAnimation(position(programs[2]), position(programs[3]), 0)!;
  const entering = build.movers.filter((m) => m.fade === "in");
  const sides = entering.filter((m) => m.piece.kind === "n").map((m) => Math.sign(m.path[0].x - m.path.at(-1)!.x));
  expect(sides.sort()).toEqual([-1, 1]);
  expect(entering.find((m) => m.piece.kind === "q")!.path.length).toBeGreaterThan(2);
});

test("every piece has landed when the animation ends", () => {
  const build = buildAnimation(position(programs[2]), position(programs[3]), 100)!;
  for (const m of build.movers) {
    const { x, y } = moverAt(m, build.start, build.end);
    expect(x).toBeCloseTo(m.path.at(-1)!.x);
    expect(y).toBeCloseTo(m.path.at(-1)!.y);
  }
});

test("renaming a variable moves nothing", () => {
  expect(buildAnimation(position("a = 3"), position("total = 3"), 0)).toBeUndefined();
});
