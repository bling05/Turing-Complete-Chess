import type { Board } from "../chess/board";
import type { Program } from "../lang/machine";
import { Run } from "./run";

const CHECKPOINT_EVERY = 1024;
export const MAX_MOVES = 3_000_000;

// Records a run as it is generated, so playback can jump to any move.
export class Timeline {
  readonly run: Run;
  private replay: Board;
  private checkpoints: Board[] = [];
  // King square after each move, plus the start.
  readonly trailX: number[] = [];
  readonly trailY: number[] = [];
  // For each instruction step: the instruction, its source line, and the variable values after it.
  readonly pcs: number[] = [0];
  readonly lines: number[] = [0];
  readonly values: number[][];
  tooLong = false;

  constructor(readonly program: Program) {
    this.run = new Run(program);
    this.replay = this.run.stage.board.clone();
    this.checkpoints.push(this.replay.clone());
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
      this.replay.move(moves[i]);
      const king = this.replay.kings.b!;
      this.trailX.push(king.x);
      this.trailY.push(king.y);
      if ((i + 1) % CHECKPOINT_EVERY === 0) this.checkpoints.push(this.replay.clone());
    }
  }

  boardAt(ply: number): Board {
    const block = Math.min(Math.floor(ply / CHECKPOINT_EVERY), this.checkpoints.length - 1);
    const board = this.checkpoints[block].clone();
    for (let i = block * CHECKPOINT_EVERY; i < ply; i++) board.move(this.moves[i]);
    return board;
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
