import type { Board, Kind, Piece, Placed, Square } from "../chess/board";
import type { MachineRun } from "../sim/machineRun";
import { stationX } from "../sim/machineStage";
import { ProgramRun, RAIL_ROW, ROOM_WIDTH, roomX, SHELF_ROW, type Card } from "../sim/programRun";

// How long the squares take to pop in, spreading out from the king.
const TILE_MS = 260;
const TILE_SPREAD_MS = 22;
const TILES_FIRST_MS = 350;
// The share of each move spent moving. The rest is a short stop, so landings have weight.
const TRAVEL = 0.75;
const SQUASH_MS = 150;
const SETTLE_MS = 350;
const THUD_REACH = 14;
const SHIFT_MS = 500;
const SHIFT_STAGGER_MS = 40;
const TOWER_STAGGER_MS = 150;
const STAGGERED_TOWERS = 6;
const ROOM_STAGGER_MS = 120;
const STAGGERED_ROOMS = 8;
// New towers wait for the others to make room.
const GAP_MS = 300;
const TOWER_BOTTOM = 2;
const MARCH = 8;
// Pawns at the front of a file set off first.
const PAWN_GAP_MS = 24;
const FRONT_ROW = 18;
const MAX_STEPS = 10;
const MAX_SLIDE = 12;
const LANDING_GAP_MS = 110;
const MAX_LANDINGS = 24;

type Direction = [dx: number, dy: number];
const STRAIGHT: Direction[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGONAL: Direction[] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const JUMPS: Direction[] = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const SLIDES: Partial<Record<Kind, Direction[]>> = { q: [...STRAIGHT, ...DIAGONAL], r: STRAIGHT, b: DIAGONAL };

// How each piece comes in: how many moves, how long each takes, and how long
// it waits for the pieces before it.
const ENTRANCE: Record<Kind, { moves: number; ms: number; wait: number }> = {
  p: { moves: MARCH, ms: 85, wait: 0 },
  r: { moves: 2, ms: 300, wait: 100 },
  b: { moves: 2, ms: 320, wait: 500 },
  n: { moves: 4, ms: 210, wait: 250 },
  k: { moves: 5, ms: 170, wait: 300 },
  q: { moves: 3, ms: 270, wait: 650 },
};

// `path` is every square the piece stops on, from first to last.
export type Mover = { piece: Piece; path: Square[]; delay: number; ms: number; fade?: "in" | "out" };
// The pieces that move when one starting position replaces another. `settled`
// is where they end up, so those squares stay empty until then. `thuds` are
// queens slamming home, which bounce what's around them. `tiles` pops the
// board's squares in first. Times are milliseconds after `start`.
export type Thud = Square & { time: number };
export type Build = { start: number; end: number; movers: Mover[]; settled: Set<string>; landings: number[]; thuds: Thud[]; tiles: boolean };
export type Position = { run: MachineRun; board: Board };

const at = (x: number, y: number) => `${x},${y}`;
const order = (a: Square, b: Square) => a.x - b.x || a.y - b.y;
const ofKind = (pieces: Placed[], kind: Kind) => pieces.filter((p) => p.piece.kind === kind).sort(order);
const pick = <T>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
const distance = (a: Square, b: Square) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// A random route to `target`, found backwards from it. Every leg is a move the
// piece could make with the rest of the position in place.
function route(board: Board, target: Square, kind: Kind, side: 1 | -1): Square[] {
  if (kind === "p") return [{ x: target.x, y: target.y - MARCH }, target];
  const path = [target];
  const free = ({ x, y }: Square) => !board.get(x, y) && !path.some((p) => p.x === x && p.y === y);
  for (let i = 0; i < ENTRANCE[kind].moves; i++) {
    const from = path[0];
    let options: Square[] = [];
    if (SLIDES[kind]) {
      for (const [dx, dy] of SLIDES[kind]) {
        for (let n = 1; n <= MAX_SLIDE; n++) {
          const square = { x: from.x + dx * n, y: from.y + dy * n };
          if (!free(square)) break;
          options.push(square);
        }
      }
      const long = options.filter((s) => distance(s, from) >= 3);
      const away = long.filter((s) => distance(s, target) > distance(from, target) + 2);
      options = away.length ? away : long.length ? long : options;
    } else {
      const jumps = kind === "n" ? JUMPS : [...STRAIGHT, ...DIAGONAL];
      options = jumps.map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy })).filter(free);
      const sideways = options.filter((s) => (s.x - from.x) * side > 0);
      if (sideways.length) options = sideways;
    }
    const before = pick(options);
    if (!before) break;
    path.unshift(before);
  }
  // A piece walled in on every side drops in from above.
  return path.length > 1 ? path : [{ x: target.x, y: target.y + MARCH }, target];
}

// Knights moving along a row zigzag there in real knight moves, unless it's far.
function shiftPath(piece: Piece, from: Square, to: Square): Square[] {
  const dx = to.x - from.x;
  if (piece.kind !== "n" || from.y !== to.y || dx % 4 !== 0 || Math.abs(dx) > 16) return [from, to];
  const path: Square[] = [];
  for (let i = 0; i <= Math.abs(dx) / 2; i++) path.push({ x: from.x + i * 2 * Math.sign(dx), y: from.y + (i % 2) });
  return path;
}

// Splits the pieces into towers, the program's rooms, its shelf, its counter,
// and the ground below them.
function sortPieces({ run, board }: Position) {
  const towers: Placed[][] = run.stations.map(() => []);
  const rooms: Placed[][] = run instanceof ProgramRun ? run.cards.map(() => []) : [];
  const shelf: Placed[] = [];
  const counter: Placed[] = [];
  const ground: Placed[] = [];
  const first = roomX(run.stations.length, 1);
  for (const placed of board.pieces()) {
    if (rooms.length > 0 && placed.y >= SHELF_ROW && placed.x >= first - 4) {
      if (placed.y === SHELF_ROW) shelf.push(placed);
      else if (placed.y === RAIL_ROW) counter.push(placed);
      else rooms[Math.floor((placed.x - first) / ROOM_WIDTH)].push(placed);
      continue;
    }
    const tower = placed.y >= TOWER_BOTTOM ? towers[Math.floor((placed.x + 5) / stationX(1))] : undefined;
    (tower ?? ground).push(placed);
  }
  return { towers, rooms, shelf: shelf.sort(order), counter, ground: ground.sort(order) };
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
  const fresh = found.filter((match) => match === undefined).length;
  const removed = [...old.values()];
  return { matches: found.map((match) => match ?? removed.shift()), removed, mostlyNew: fresh > 1 && fresh > found.length / 2 };
}

// Which old room each new one comes from: the same instructions at the start
// and at the end. Those in between are new.
function matchRooms(before: MachineRun, after: MachineRun) {
  if (!(before instanceof ProgramRun) || !(after instanceof ProgramRun)) return [];
  const key = (run: ProgramRun, card: Card) =>
    [card.kind, "tower" in card && run.stations[card.tower - 1].reg, (card.kind === "add" || card.kind === "subtract") && card.number].join(" ");
  const old = before.cards.map((card) => key(before, card));
  const next = after.cards.map((card) => key(after, card));
  const shortest = Math.min(old.length, next.length);
  let start = 0;
  while (start < shortest && old[start] === next[start]) start++;
  let end = 0;
  while (end < shortest - start && old[old.length - 1 - end] === next[next.length - 1 - end]) end++;
  return next.map((_, i) => (i < start ? i : i >= next.length - end ? i - next.length + old.length : undefined));
}

const roomWait = (room: number) => ROOM_STAGGER_MS * Math.min(room, STAGGERED_ROOMS);
const shelfWait = (i: number) => Math.min(i * 15, 600);

const towerWait = (station: number) => TOWER_STAGGER_MS * Math.min(station, STAGGERED_TOWERS);

function enter(board: Board, pieces: Placed[], delay: number): Mover[] {
  const counts: Partial<Record<Kind, number>> = {};
  return [...pieces].sort(order).map((p) => {
    const { kind } = p.piece;
    const count = (counts[kind] = (counts[kind] ?? 0) + 1);
    const { moves, ms, wait } = ENTRANCE[kind];
    // Two of a kind come from opposite sides, one just after the other.
    const pair = kind === "p" ? PAWN_GAP_MS * Math.min(Math.max(FRONT_ROW - p.y, 0), FRONT_ROW) : ((count - 1) % 2) * 100;
    const path = route(board, p, kind, count % 2 ? -1 : 1);
    return { piece: p.piece, path, delay: delay + wait + pair, ms: kind === "p" ? moves * ms : (path.length - 1) * ms, fade: "in" };
  });
}

function leave(board: Board, pieces: Placed[], delay: number): Mover[] {
  return pieces.map((p, i) => {
    const { moves, ms } = ENTRANCE[p.piece.kind];
    // Pawns only go forwards.
    const path = p.piece.kind === "p" ? [p, { x: p.x, y: p.y + MARCH }] : route(board, p, p.piece.kind, i % 2 ? -1 : 1).reverse();
    return { piece: p.piece, path, delay, ms: (moves * ms) / 1.5, fade: "out" };
  });
}

function finish(movers: Mover[], start: number, tiles = false): Build | undefined {
  if (movers.length === 0) return undefined;
  const pawnsFirst = (m: Mover) => (m.piece.kind === "p" ? 0 : 1);
  const arriving = movers.filter((m) => m.fade !== "out");
  const touchdowns = arriving
    .filter((m) => m.piece.kind !== "p")
    .flatMap((m) => m.path.slice(1).map((_, i) => m.delay + ((i + TRAVEL) * m.ms) / (m.path.length - 1)))
    .sort((a, b) => a - b);
  const landings: number[] = [];
  for (const time of touchdowns) if (landings.length < MAX_LANDINGS && time - (landings.at(-1) ?? -Infinity) >= LANDING_GAP_MS) landings.push(time);
  const thuds = arriving
    .filter((m) => m.piece.kind === "q" && m.path.length > 2)
    .map((m) => ({ ...m.path[m.path.length - 1], time: m.delay + (m.ms * (m.path.length - 2 + TRAVEL)) / (m.path.length - 1) }));
  return {
    start,
    end: start + SETTLE_MS + movers.reduce((end, m) => Math.max(end, m.delay + m.ms), 0),
    movers: movers.sort((a, b) => pawnsFirst(a) - pawnsFirst(b)),
    settled: new Set(arriving.map((m) => m.path[m.path.length - 1]).map(({ x, y }) => at(x, y))),
    landings,
    thuds,
    tiles,
  };
}

// Brings every piece in from nothing. Pieces further right come later.
export function assembleAnimation(board: Board, start: number, run?: MachineRun): Build | undefined {
  if (!run) return finish(enter(board, board.pieces(), TILES_FIRST_MS), start, true);
  const { towers, rooms, shelf, counter, ground } = sortPieces({ run, board });
  return finish([...enter(board, ground, TILES_FIRST_MS), ...towers.flatMap((pieces, station) => enter(board, pieces, TILES_FIRST_MS + towerWait(station))), ...shelf.flatMap((pawn, i) => enter(board, [pawn], TILES_FIRST_MS + shelfWait(i))), ...rooms.flatMap((pieces, room) => enter(board, pieces, TILES_FIRST_MS + GAP_MS + roomWait(room))), ...enter(board, counter, TILES_FIRST_MS + GAP_MS)], start, true);
}

// Turns one machine position into another, or assembles it when little is kept.
export function buildAnimation(before: Position, after: Position, start: number): Build | undefined {
  const { matches, removed, mostlyNew } = matchTowers(before.run, after.run);
  if (mostlyNew) return assembleAnimation(after.board, start, after.run);
  const old = sortPieces(before);
  const next = sortPieces(after);
  const movers: Mover[] = [];

  const move = (piece: Piece, from: Square, to: Square, delay: number) => {
    if (from.x === to.x && from.y === to.y) return;
    const path = shiftPath(piece, from, to);
    movers.push({ piece, path, delay, ms: Math.max(SHIFT_MS, (path.length - 1) * 130) });
  };

  let added = 0;
  next.towers.forEach((pieces, station) => {
    const match = matches[station];
    if (match === undefined) {
      movers.push(...enter(after.board, pieces, GAP_MS + towerWait(added++)));
      return;
    }
    const delay = SHIFT_STAGGER_MS * Math.min(station, STAGGERED_TOWERS);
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
      else movers.push({ piece: p.piece, path: [{ x, y: oldTop }, p], delay, ms: SHIFT_MS, fade: "in" });
    }
    for (const p of oldPawns) {
      const x = p.x + shift;
      if (!newSquares.has(at(x, p.y))) movers.push({ piece: p.piece, path: [p, { x, y: newTop }], delay, ms: SHIFT_MS, fade: "out" });
    }
    for (const kind of ["q", "n"] as const) {
      const from = ofKind(old.towers[match], kind);
      ofKind(pieces, kind).forEach((p, i) => move(p.piece, from[i], p, delay));
    }
  });

  const roomMatches = matchRooms(before.run, after.run);
  const kept = new Set(roomMatches);
  old.rooms.forEach((pieces, room) => {
    if (!kept.has(room)) movers.push(...leave(before.board, pieces, 0));
  });
  let built = 0;
  next.rooms.forEach((pieces, room) => {
    const match = roomMatches[room];
    if (match === undefined) {
      movers.push(...enter(after.board, pieces, GAP_MS + roomWait(built++)));
      return;
    }
    const shift = roomX(after.run.stations.length, room + 1) - roomX(before.run.stations.length, match + 1);
    const squares = new Map(old.rooms[match].map((p) => [at(p.x + shift, p.y), p]));
    const fresh: Placed[] = [];
    for (const p of pieces) {
      const from = squares.get(at(p.x, p.y));
      if (from?.piece.kind !== p.piece.kind) fresh.push(p);
      else {
        move(p.piece, from, p, SHIFT_STAGGER_MS * Math.min(room, STAGGERED_ROOMS));
        squares.delete(at(p.x, p.y));
      }
    }
    movers.push(...enter(after.board, fresh, GAP_MS), ...leave(before.board, [...squares.values()], 0));
  });

  const oldShelf = new Set(old.shelf.map((p) => p.x));
  const newShelf = new Set(next.shelf.map((p) => p.x));
  next.shelf.filter((p) => !oldShelf.has(p.x)).forEach((p, i) => movers.push(...enter(after.board, [p], shelfWait(i))));
  movers.push(...leave(before.board, old.shelf.filter((p) => !newShelf.has(p.x)), 0));
  if (old.counter.length && next.counter.length) move(next.counter[0].piece, old.counter[0], next.counter[0], 0);
  else movers.push(...enter(after.board, next.counter, GAP_MS), ...leave(before.board, old.counter, 0));

  for (const station of removed) movers.push(...leave(before.board, old.towers[station], 0));

  // Every position has the same kings, fences and walkers, and some have two
  // bishops. A bishop never leaves its colour, so that tells the two apart.
  const role = ({ x, y, piece }: Placed) => piece.color + piece.kind + (piece.kind === "b" ? (x + y) & 1 : "");
  const waiting = [...old.ground];
  for (const p of next.ground) {
    const match = waiting.findIndex((w) => role(w) === role(p));
    if (match < 0) movers.push(...enter(after.board, [p], GAP_MS));
    else move(p.piece, waiting.splice(match, 1)[0], p, 0);
  }
  movers.push(...leave(before.board, waiting, 0));
  return finish(movers, start);
}

// Pulls back a little, then shoots forward and stops dead.
const snap = (t: number) => t * t * (2.2 * t - 1.2);

// How flat a piece is `since` milliseconds after it lands: 0 is its normal shape.
const squash = (since: number) => (since <= 0 || since >= SQUASH_MS ? 0 : Math.sin((Math.PI * since) / SQUASH_MS));

// Where a piece is at `now`, how high off the board, and the squares of the
// move it's making. Knights leap; the rest slide.
export function moverAt({ piece, path, delay, ms, fade }: Mover, start: number, now: number) {
  const elapsed = now - start - delay;
  const t = Math.min(Math.max(elapsed / ms, 0), 1);
  const legs = path.length - 1;
  const leg = Math.min(Math.floor(t * legs), legs - 1);
  const from = path[leg];
  const to = path[leg + 1];
  // Pawns march up a file one square at a time.
  const rows = Math.abs(to.y - from.y);
  const steps = piece.kind === "p" && from.x === to.x && rows <= MAX_STEPS ? Math.max(rows, 1) : 1;
  const along = (t * legs - leg) * steps;
  const step = Math.min(Math.floor(along), steps - 1);
  const part = Math.min((along - step) / TRAVEL, 1);
  const done = (step + (piece.kind === "n" ? part : snap(part))) / steps;
  const stepMs = ms / legs / steps;
  const landedFor = elapsed - (leg * steps + step + TRAVEL) * stepMs;
  const heavy = piece.kind === "q" || piece.kind === "n" ? 0.3 : 0.16;
  return {
    x: from.x + (to.x - from.x) * done,
    y: from.y + (to.y - from.y) * done,
    lift: piece.kind === "n" ? 4 * part * (1 - part) * 1.3 : 0,
    flat: squash(landedFor) * heavy,
    alpha: fade === "in" ? Math.min(t * 4, 1) : fade === "out" ? Math.min((1 - t) * 2, 1) : 1,
    from,
    to,
    moving: t > 0 && t < 1,
  };
}

// How high nearby pieces jump when a queen slams down, spreading out from her.
export function bounceAt({ thuds, start }: Build, { x, y }: Square, now: number) {
  let lift = 0;
  for (const thud of thuds) {
    const away = Math.max(Math.abs(thud.x - x), Math.abs(thud.y - y));
    const t = (now - start - thud.time - away * 14) / 200;
    if (away > 0 && away < THUD_REACH && Math.abs(thud.x - x) < 6 && t > 0 && t < 1) lift = Math.max(lift, 4 * t * (1 - t) * 0.45 * (1 - away / THUD_REACH));
  }
  return lift;
}

// The size of a square as it pops in, a little too big before it settles.
export function tileAt({ start, tiles }: Build, away: number, now: number) {
  if (!tiles) return 1;
  const t = Math.min(Math.max((now - start - away * TILE_SPREAD_MS) / TILE_MS, 0), 1);
  return 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
}
