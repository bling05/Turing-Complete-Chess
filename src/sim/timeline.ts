import type { Board } from "../chess/board";
import type { Program } from "../lang/machine";
import { notation } from "../chess/notation";
import { MachineRun } from "./machineRun";
import { IntList } from "./moves";
import { ProgramRun } from "./programRun";
import { Run } from "./run";

const CHECKPOINT_EVERY = 1024;
const MAX_MOVES = 5_000_000;

export type View = "graph" | "machine";

// Records a run as it is generated, so playback can jump to any move.
export class Timeline {
  readonly run: Run | MachineRun;
  private replay: Board;
  private checkpoints: Board[] = [];
  // Big boards are costly to copy, so they keep fewer checkpoints.
  private every: number;
  // The board last asked for. Nearby moves step it forward or back instead of copying.
  private cursor: Board;
  private cursorPly = 0;
  private reversible = true;
  // King square after each move, plus the start.
  readonly trailX = new IntList();
  readonly trailY = new IntList();
  // For each instruction step: the instruction, its source line, and the variable values after it.
  // Values are packed one row per step, `width` numbers to a row.
  readonly pcs = new IntList();
  readonly lines = new IntList();
  private history = new IntList();
  // Steps that start a new line of code. Between them, values can be half
  // moved into helpers, so pictures read values from just before a start.
  private starts = new IntList();
  private width: number;
  tooLong = false;

  constructor(
    readonly program: Program,
    readonly view: View = "graph",
    // Keep the machine's instructions on the board too.
    stored = false,
  ) {
    this.run = view === "graph" ? new Run(program) : stored ? new ProgramRun(program) : new MachineRun(program);
    this.replay = this.run.stage.board.clone();
    this.every = CHECKPOINT_EVERY * Math.max(1, Math.ceil(this.replay.size / 128));
    this.checkpoints.push(this.replay.clone());
    this.cursor = this.replay.clone();
    const king = this.replay.kings.b!;
    this.trailX.push(king.x);
    this.trailY.push(king.y);
    this.pcs.push(0);
    this.lines.push(0);
    this.width = program.vars.length;
    this.record();
  }

  private record() {
    for (const name of this.program.vars) this.history.push(this.run.machine.regs[name]);
  }

  // Steps recorded so far, counting the start.
  get steps() {
    return this.width ? this.history.length / this.width : this.pcs.length;
  }

  valueAt(step: number, index: number) {
    return this.history.at(step * this.width + index);
  }

  // The last step whose values are settled, at or before `step`.
  settled(step: number) {
    let low = 0;
    let high = this.starts.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.starts.at(mid) <= step + 1) low = mid + 1;
      else high = mid;
    }
    return low === 0 ? 0 : Math.max(this.starts.at(low - 1) - 1, 0);
  }

  valuesAt(step: number): number[] {
    return this.program.vars.map((_, i) => this.valueAt(step, i));
  }

  get moves() {
    return this.run.stage.moves;
  }

  get finished() {
    return this.run.done || this.tooLong;
  }

  // Generates more of the run, stopping after roughly `budgetMs`.
  extend(budgetMs: number) {
    const deadline = performance.now() + budgetMs;
    const { run, program } = this;
    while (!this.finished && performance.now() < deadline) {
      for (let i = 0; i < 200 && !run.done; i++) {
        const pc = run.machine.pc;
        run.next();
        this.pcs.push(pc);
        const line = program.instrs[pc].line;
        if (line !== this.lines.at(this.lines.length - 1)) this.starts.push(this.lines.length);
        this.lines.push(line);
        this.record();
      }
      this.catchUp();
      if (this.moves.length > MAX_MOVES) this.tooLong = true;
    }
  }

  private catchUp() {
    const moves = this.moves;
    for (let i = this.trailX.length - 1; i < moves.length; i++) {
      if (this.replay.move(moves.at(i))) this.reversible = false;
      const king = this.replay.kings.b!;
      this.trailX.push(king.x);
      this.trailY.push(king.y);
      if ((i + 1) % this.every === 0) this.checkpoints.push(this.replay.clone());
    }
  }

  // The board after `ply` moves. It's shared and changes on the next call, so don't keep it or change it.
  boardAt(ply: number): Board {
    const block = Math.min(Math.floor(ply / this.every), this.checkpoints.length - 1);
    const fromCheckpoint = ply - block * this.every;
    const distance = Math.abs(ply - this.cursorPly);
    if (distance > fromCheckpoint || (ply < this.cursorPly && !this.reversible)) {
      this.cursor = this.checkpoints[block].clone();
      this.cursorPly = block * this.every;
    }
    for (; this.cursorPly < ply; this.cursorPly++) this.cursor.move(this.moves.at(this.cursorPly));
    for (; this.cursorPly > ply; this.cursorPly--) {
      const { from, to } = this.moves.at(this.cursorPly - 1);
      this.cursor.move({ from: to, to: from });
    }
    return this.cursor;
  }

  // Notation for moves `from` up to `to`, kept in `cache`. Walks the shared
  // board forward through them once, then puts it back.
  describe(from: number, to: number, cache: Map<number, string>) {
    const back = this.cursorPly;
    let moved = false;
    for (let i = Math.max(from, 0); i < to; i++) {
      if (cache.has(i)) continue;
      cache.set(i, notation(this.boardAt(i), this.moves.at(i)));
      moved = true;
    }
    if (moved) this.boardAt(back);
  }

  // Runs `look` on the board after `ply` moves, then puts the shared board back where it was.
  peek<T>(ply: number, look: (board: Board) => T): T {
    const back = this.cursorPly;
    const result = look(this.boardAt(ply));
    this.boardAt(back);
    return result;
  }

  // The instruction step being acted out at this move.
  stepAt(ply: number): number {
    const counts = this.run.moveCounts;
    let low = 0;
    let high = counts.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (counts[mid] > ply) high = mid;
      else low = mid + 1;
    }
    return counts[low] > ply ? low : counts.length - 1;
  }
}
