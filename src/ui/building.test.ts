import { expect, test } from "vitest";
import { machineProgram, MachineRun } from "../sim/machineRun";
import { buildAnimation, moverAt } from "./building";

const position = (source: string, steps = 0) => {
  const run = new MachineRun(machineProgram(source).program!);
  for (let i = 0; i < steps; i++) run.next();
  return { run, board: run.stage.board };
};
const key = (p: { x: number; y: number; piece: { color: string; kind: string } }) => `${p.piece.color}${p.piece.kind} ${p.x},${p.y}`;

const small = "a = 3\nplot(a, a)";
const programs = [
  small,
  "a = 30\nplot(a, a)",
  "a = 3\nb = 5\na += b\nplot(a, b)",
  "c = 4\na = 3\nb = 5\nc += a\nplot(a, b)",
  "a = 2\na -= 5\nplot(a, a)",
];

test("the old pieces turn into exactly the new ones", () => {
  for (const before of programs) {
    for (const after of programs) {
      for (const steps of [0, 4, 1000]) {
        const old = position(before, steps);
        const next = position(after);
        const movers = buildAnimation(old, next, 0)?.movers ?? [];
        const pieces = new Set(old.board.pieces().map(key));
        for (const m of movers) if (m.fade !== "in") expect(pieces.delete(key({ ...m.from, piece: m.piece }))).toBe(true);
        for (const m of movers) if (m.fade !== "out") pieces.add(key({ ...m.to, piece: m.piece }));
        expect([...pieces].sort()).toEqual(next.board.pieces().map(key).sort());
      }
    }
  }
});

test("every piece has landed when the animation ends", () => {
  const build = buildAnimation(position(programs[0]), position(programs[3]), 100)!;
  for (const m of build.movers) {
    const { x, y } = moverAt(m, build.start, build.end);
    expect(x).toBeCloseTo(m.to.x);
    expect(y).toBeCloseTo(m.to.y);
  }
});

test("renaming a variable moves nothing", () => {
  expect(buildAnimation(position("a = 3"), position("total = 3"), 0)).toBeUndefined();
});
