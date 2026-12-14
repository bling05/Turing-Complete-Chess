import type { Board, Piece, Placed, Square } from "../chess/board";
import type { MachineRun } from "../sim/machineRun";
import { stationX } from "../sim/machineStage";

const MOVE_MS = 450;
const TOWER_STAGGER_MS = 300;
const PIECE_STAGGER_MS = 150;
export const BUILD_MS = MOVE_MS + TOWER_STAGGER_MS + PIECE_STAGGER_MS;
const DROP = 8;
const TOWER_BOTTOM = 2;
const MAX_LANDINGS = 6;

type Mover = { piece: Piece; from: Square; to: Square; delay: number; fade?: "in" | "out" };
// The pieces that move when one starting position replaces another. `settled`
// is where they end up, so those squares stay empty until then. `landings`
// are the times that pieces touch down, for sound.
export type Build = { start: number; end: number; movers: Mover[]; settled: Set<string>; landings: number[] };
export type Position = { run: MachineRun; board: Board };

const at = (x: number, y: number) => `${x},${y}`;
const order = (a: Square, b: Square) => a.x - b.x || a.y - b.y;
const ofKind = (pieces: Placed[], kind: Piece["kind"]) => pieces.filter((p) => p.piece.kind === kind).sort(order);

// Splits the pieces into towers, by station, and everything below them.
function sortPieces({ run, board }: Position) {
  const towers: Placed[][] = run.stations.map(() => []);
  const ground: Placed[] = [];
  for (const placed of board.pieces()) {
    const tower = placed.y >= TOWER_BOTTOM ? towers[Math.floor((placed.x + 5) / stationX(1))] : undefined;
    (tower ?? ground).push(placed);
  }
  return { towers, ground: ground.sort(order) };
}

// Which old tower each new one comes from. Leftovers are paired in order, so a renamed variable keeps its tower.
function matchTowers(before: MachineRun, after: MachineRun) {
  const name = ({ reg, negative }: MachineRun["stations"][number]) => `${reg} ${negative}`;
  const old = new Map(before.stations.map((s, i) => [name(s), i]));
  const found = after.stations.map((s) => {
    const match = old.get(name(s));
    old.delete(name(s));
    return match;
  });
  const removed = [...old.values()];
  return { matches: found.map((match) => match ?? removed.shift()), removed };
}

export function buildAnimation(before: Position, after: Position, start: number): Build | undefined {
  const old = sortPieces(before);
  const next = sortPieces(after);
  const { matches, removed } = matchTowers(before.run, after.run);
  const movers: Mover[] = [];
  const last = Math.max(old.towers.length, next.towers.length, 2) - 1;
  const towerDelay = (station: number) => (TOWER_STAGGER_MS * station) / last;
  const rowDelay = (y: number) => PIECE_STAGGER_MS * Math.min(y / 20, 1);
  const above = ({ x, y }: Square) => ({ x, y: y + DROP });

  const move = (piece: Piece, from: Square, to: Square, delay: number) => {
    if (from.x !== to.x || from.y !== to.y) movers.push({ piece, from, to, delay });
  };

  next.towers.forEach((pieces, station) => {
    const match = matches[station];
    const delay = towerDelay(station);
    if (match === undefined) {
      for (const p of pieces) movers.push({ piece: p.piece, from: above(p), to: p, delay: delay + rowDelay(p.y), fade: "in" });
      return;
    }
    const shift = stationX(station - match);
    const oldPawns = ofKind(old.towers[match], "p");
    const newPawns = ofKind(pieces, "p");
    const oldSquares = new Set(oldPawns.map((p) => at(p.x, p.y)));
    const newSquares = new Set(newPawns.map((p) => at(p.x, p.y)));
    const oldTop = oldPawns.reduce((top, p) => Math.max(top, p.y), 0);
    const newTop = newPawns.reduce((top, p) => Math.max(top, p.y), 0);
    // A taller tower's extra pawns rise out of the old top, and a shorter one's sink into the new top.
    for (const p of newPawns) {
      const x = p.x - shift;
      if (oldSquares.has(at(x, p.y))) move(p.piece, { x, y: p.y }, p, delay);
      else movers.push({ piece: p.piece, from: { x, y: oldTop }, to: p, delay, fade: "in" });
    }
    for (const p of oldPawns) {
      const x = p.x + shift;
      if (!newSquares.has(at(x, p.y))) movers.push({ piece: p.piece, from: p, to: { x, y: newTop }, delay, fade: "out" });
    }
    for (const kind of ["q", "n"] as const) {
      const from = ofKind(old.towers[match], kind);
      ofKind(pieces, kind).forEach((p, i) => move(p.piece, from[i], p, delay));
    }
  });

  for (const station of removed) {
    for (const p of old.towers[station]) movers.push({ piece: p.piece, from: p, to: above(p), delay: towerDelay(station) + rowDelay(p.y), fade: "out" });
  }

  // Every position has the same kings, fences, walkers and bishops. A bishop
  // never leaves its colour, so that tells the two apart.
  const role = ({ x, y, piece }: Placed) => piece.color + piece.kind + (piece.kind === "b" ? (x + y) & 1 : "");
  const waiting = [...old.ground];
  for (const p of next.ground) {
    const [from] = waiting.splice(waiting.findIndex((w) => role(w) === role(p)), 1);
    move(p.piece, from, p, p.piece.kind === "b" ? TOWER_STAGGER_MS : 0);
  }

  if (movers.length === 0) return undefined;
  const arriving = movers.filter((m) => m.fade !== "out");
  const times = [...new Set(arriving.map((m) => Math.round(m.delay / 50) * 50 + MOVE_MS))].sort((a, b) => a - b);
  const every = Math.ceil(times.length / MAX_LANDINGS);
  return {
    start,
    end: start + BUILD_MS,
    movers,
    settled: new Set(arriving.map((m) => at(m.to.x, m.to.y))),
    landings: times.filter((_, i) => i % every === 0),
  };
}

// Where a piece is at `now`. Knights hop; the rest slide.
export function moverAt({ piece, from, to, delay, fade }: Mover, start: number, now: number) {
  const t = Math.min(Math.max((now - start - delay) / MOVE_MS, 0), 1);
  const eased = t * t * (3 - 2 * t);
  const hop = piece.kind === "n" ? Math.sin(Math.PI * t) * 1.5 : 0;
  return {
    x: from.x + (to.x - from.x) * eased,
    y: from.y + (to.y - from.y) * eased + hop,
    alpha: fade === "in" ? Math.min(t * 2, 1) : fade === "out" ? 1 - t : 1,
  };
}
