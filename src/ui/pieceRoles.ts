import type { Board, Square } from "../chess/board";
import { displayName } from "../lang/compile";
import type { MachineRun } from "../sim/machineRun";
import { FENCE_X, stationX, towerValue, WALKER_ROW } from "../sim/machineStage";
import { CARD_ROW, counterSquare, currentRoom, ProgramRun, ROOM_WIDTH, roomX, SHELF_ROW } from "../sim/programRun";
import type { Run } from "../sim/run";
import { UNIT } from "../sim/stage";

// What a piece is for, shown when the pointer is over it.
export type Role = { title: string; job: string };

const WAIT: Role = { title: "wait", job: "Makes a spare move when White needs Black to move first." };

const MEANINGS = { add: "add", subtract: "subtract", clear: "set to 0", test: "check if it's 0", jump: "go to another step", stalemate: "stalemate", checkmate: "checkmate" };

function stepRole(run: ProgramRun, board: Board, { x, y }: Square): Role | undefined {
  const towers = run.stations.length;
  const room = Math.floor((x - roomX(towers, 1)) / ROOM_WIDTH) + 1;
  const card = run.cards[room - 1];
  const column = x - roomX(towers, room);
  if (y === SHELF_ROW) {
    if (board.get(x, y)) return { title: "wall", job: "Holds up the program counter and shields the king from the pieces above." };
    return card?.kind === "checkmate" && column === 0 ? { title: "checkmate", job: "The program ends here. The queen drops through it to checkmate the king." } : undefined;
  }
  if (!board.get(x, y) || !card || y < CARD_ROW) return undefined;
  if (column === 0) return { title: MEANINGS[card.kind], job: `What step ${room} does.` };
  if (column === 2 && "tower" in card) return { title: `var: ${displayName(run.stations[card.tower - 1].reg)}`, job: `The variable step ${room} uses, tower ${card.tower}.` };
  if (!("number" in card)) return undefined;
  if (card.kind === "test") return { title: `step: ${card.number}`, job: "Where to go if it's 0." };
  if (card.kind === "jump") return { title: `step: ${card.number}`, job: "Where to go next." };
  return { title: `amount: ${card.number}`, job: `How much to ${card.kind}.` };
}

export function machineRole(run: MachineRun, board: Board, square: Square): Role | undefined {
  const { x, y } = square;
  const piece = board.get(x, y);
  if (run instanceof ProgramRun) {
    const counter = counterSquare(board, run.stations.length);
    if (counter.x === x && counter.y === y) {
      const job = y === 0 ? "Dropped from the last step to checkmate the king." : `Marks the current step: ${currentRoom(board, run.stations.length)}. If the program ends in checkmate, she drops to give it.`;
      return { title: "program counter", job };
    }
    if (x >= roomX(run.stations.length, 1) - 4 && y >= SHELF_ROW) return stepRole(run, board, square);
  }
  if (!piece) return undefined;
  if (piece.kind === "k") return piece.color === "w" ? WAIT : { title: "zero flag", job: "His only legal move shows if a variable is 0: left for yes, right for no." };
  if (piece.kind === "r") {
    if (x === FENCE_X) return { title: "fence", job: `Guards the row ${y > 0 ? "above" : "below"} the king, so he stays in his corridor.` };
    return y === WALKER_ROW ? { title: "carriage", job: "Keeps the king between two columns and walks him from tower to tower." } : undefined;
  }
  const { halter } = run.stage;
  if (piece.kind === "q" && x === halter.x && (y === halter.y || y === 0)) return { title: "halt", job: "Drops to the king's row to checkmate him when the program ends." };
  const station = Math.floor((x + 5) / stationX(1));
  const tower = run.stations[station];
  if (!tower) return undefined;
  const name = displayName(tower.reg);
  if (piece.kind === "q") {
    const value = towerValue(board, station);
    if (tower.negative) return { title: `var value: ${name} = ${-value || 0}`, job: `Her height is how far ${name} is below 0.` };
    return { title: `var value: ${name} = ${value}`, job: "Her height is the number." };
  }
  if (piece.kind === "n") return { title: "gate", job: `Steps aside when White checks if ${name} is ${tower.negative ? "below 0" : "0"}, so the queen can attack the king's row.` };
  return { title: "wall", job: `Blocks the other lines of the queen that holds ${name}.` };
}

export function graphRole(run: Run, board: Board, { x, y }: Square): Role | undefined {
  const piece = board.get(x, y);
  if (!piece) return undefined;
  if (piece.kind === "k") {
    if (piece.color === "w") return WAIT;
    const [across, up] = run.program.plot;
    const values = [across && `${displayName(across)} = ${Math.floor(x / UNIT)}`, up && up !== across && `${displayName(up)} = ${Math.floor(y / UNIT)}`].filter(Boolean);
    return { title: `var values: ${values.join(", ")}`, job: "How far across and how far up he is are the numbers." };
  }
  if (piece.kind === "r") return { title: "container", job: "One of six that box the king in and move him one step at a time." };
  const held = run.laneAt({ x, y });
  return held && { title: `var value: ${displayName(held.reg)} = ${held.value}`, job: "The knight's distance down its lane is the number." };
}
