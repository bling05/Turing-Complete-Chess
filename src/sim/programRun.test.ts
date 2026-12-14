import { describe, expect, test } from "vitest";
import { status } from "../chess/rules";
import { examples } from "../examples";
import { run as compute } from "../lang/machine";
import { machineProgram } from "./machineRun";
import { CARD_ROW, counterSquare, ProgramRun, readCard, roomX, storedReason } from "./programRun";

const stored = (source: string) => new ProgramRun(machineProgram(source).program!, true);

const multiply = `total = 0
count = 8
while count > 0:
    total += 15
    count -= 1
`;

describe("the program on the board", () => {
  test("works out 15 × 8 with every Black move forced", () => {
    const run = stored(multiply);
    run.runToEnd();
    expect(run.machine.regs.total).toBe(120);
    expect(run.machine.stalemate).toBe(false);
    expect(status(run.stage.board, "b")).toBe("checkmate");
    expect(counterSquare(run.stage.board, run.stations.length).y).toBe(0);
    const { x, y } = run.stage.queenSquare(run.station("total")!, 120);
    expect(run.stage.board.get(x, y)?.kind).toBe("q");
  });

  test("every instruction reads back from its pieces", () => {
    const run = stored(multiply);
    run.cards.forEach((card, i) => expect(readCard(run.stage.board, run.stations.length, i + 1)).toEqual(card));
  });

  // White reads the board, not the code: changing the pieces changes the program.
  test("taking one pawn off the 15 makes it work out 14 × 8", () => {
    const run = stored(multiply);
    const room = run.cards.findIndex((card) => card.kind === "add" && card.number === 15) + 1;
    run.stage.board.set(roomX(run.stations.length, room) + 4, CARD_ROW + 14, undefined);
    run.runToEnd();
    expect(run.machine.regs.total).toBe(112);
  });

  test("lifting a queen by hand changes the answer", () => {
    const run = stored(multiply);
    const count = run.station("count")!;
    while (run.machine.regs.count !== 8) run.next();
    run.stage.board.move({ from: run.stage.queenSquare(count, 8), to: run.stage.queenSquare(count, 3) });
    run.runToEnd();
    expect(run.machine.regs.total).toBe(45);
  });

  test("different programs with the same variables get different boards", () => {
    const board = (source: string) =>
      stored(source)
        .stage.board.pieces()
        .map((p) => `${p.piece.kind}${p.x},${p.y}`)
        .sort()
        .join(" ");
    expect(board(multiply)).not.toBe(board("total = 120\ncount = 8\ncount = 0\n"));
  });

  test("can end in stalemate", () => {
    const run = stored("a = 2\nif a == 2:\n    stalemate()\na = 5\n");
    run.runToEnd();
    expect(run.machine.stalemate).toBe(true);
    expect(status(run.stage.board, "b")).toBe("stalemate");
    expect(run.machine.regs.a).toBe(2);
  });

  for (const { id, source } of examples) {
    const { program } = machineProgram(source);
    if (!program || storedReason(program)) continue;
    test(`${id} gives the same answers as the Machine view's code`, () => {
      const checked = new ProgramRun(program, true);
      while (!checked.done && checked.stage.plies < 4000) checked.next();
      const ending = new ProgramRun(program);
      ending.runToEnd();
      expect(status(ending.stage.board, "b")).toBe(ending.machine.stalemate ? "stalemate" : "checkmate");
      const full = new ProgramRun(program, false, true);
      full.runToEnd();
      const expected = compute(program, 5_000_000).regs;
      for (const name of program.vars) expect(full.machine.regs[name]).toBe(expected[name]);
    });
  }
});
