import type { Board } from "../chess/board";
import type { Program } from "../lang/machine";
import { MachineRun } from "./machineRun";
import { IntList } from "./moves";
import { Run } from "./run";

const CHECKPOINT_EVERY = 1024;
export const MAX_MOVES = 5_000_000;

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
  readonly pcs: number[] = [0];
  readonly lines: number[] = [0];
  readonly values: number[][];
  tooLong = false;

  constructor(
    readonly program: Program,
    readonly view: View = "graph",
  ) {
    this.run = view === "machine" ? new MachineRun(program) : new Run(program);
    this.replay = this.run.stage.board.clone();
    this.every = CHECKPOINT_EVERY * Math.max(1, Math.ceil(this.replay.size / 128));
    this.checkpoints.push(this.replay.clone());
    this.cursor = this.replay.clone();
    const king = this.replay.kings.b!;
    this.trailX.push(king.x);
    this.trailY.push(king.y);
    this.values = [program.vars.map((name) => this.run.machine.regs[name])];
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
        this.lines.push(program.instrs[pc].line);
        this.values.push(program.vars.map((name) => run.machine.regs[name]));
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
