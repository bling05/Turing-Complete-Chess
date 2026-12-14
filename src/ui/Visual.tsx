import { useRef } from "react";
import QueensBoard from "./QueensBoard";

export type VisualKind = "queens" | "golden" | "gcd" | "pi" | "beaver" | "search" | "path";

export const QUEEN_FILES = ["a", "b", "c", "d", "e", "f"];

// The variables each picture reads. It's only shown if the program has them all.
export const NEEDS: Record<VisualKind, string[]> = {
  queens: QUEEN_FILES,
  golden: ["a", "b"],
  gcd: ["a", "b"],
  pi: ["r", "x", "y", "inside"],
  beaver: ["tape[0]", "head", "state", "steps"],
  search: ["secret", "low", "high"],
  path: ["x", "y"],
};

const PHI = (1 + Math.sqrt(5)) / 2;
const TEXT = "#bababa";
const ACCENT = "#3692e7";
const GOLD = "#f5c242";

type Props = {
  kind: VisualKind;
  // A variable's value right now, as the board shows it.
  get: (name: string) => number;
  // A variable's value after an earlier step, and how many steps have run.
  history: (name: string, step: number) => number;
  step: number;
  // Where the path picture starts.
  from?: number;
};

// A picture of what one example is working out, drawn beside the board.
export default function Visual({ kind, get, history, step, from = 0 }: Props) {
  switch (kind) {
    case "queens":
      return <QueensBoard files={QUEEN_FILES} ranks={QUEEN_FILES.map(get)} />;
    case "golden":
      return <Golden get={get} history={history} step={step} />;
    case "gcd":
      return <Gcd get={get} history={history} step={step} />;
    case "pi":
      return <Pi get={get} />;
    case "beaver":
      return <Beaver get={get} />;
    case "search":
      return <Search get={get} history={history} step={step} />;
    case "path":
      return <Path history={history} step={step} from={from} />;
  }
}

type Part = Omit<Props, "kind">;

// The bigger number over the smaller one, after each line of the run. It
// closes in on the golden ratio from both sides.
function Golden({ get, history, step }: Part) {
  const points: string[] = [];
  const samples = 80;
  for (let i = 0; i <= samples; i++) {
    // Early rounds are short, so samples bunch up near the start.
    const s = Math.round((i / samples) ** 3 * step);
    const a = history("a", s);
    const b = history("b", s);
    if (a <= 0 || b <= 0) continue;
    const ratio = Math.min(Math.max(Math.max(a, b) / Math.min(a, b), 0.8), 2.4);
    points.push(`${(i / samples) * 100},${60 - (ratio - 0.8) * 30}`);
  }
  const a = get("a");
  const b = get("b");
  const phiY = 60 - (PHI - 0.8) * 30;
  return (
    <svg className="visual" viewBox="-4 -14 108 80" aria-label="b divided by a over time">
      <text x={0} y={-5} fontSize={7} fill={TEXT}>
        bigger ÷ smaller = {a > 0 && b > 0 ? (Math.max(a, b) / Math.min(a, b)).toFixed(5) : "—"}
      </text>
      <line x1={0} x2={100} y1={phiY} y2={phiY} stroke={GOLD} strokeDasharray="3 2" strokeWidth={0.8} />
      <text x={100} y={phiY - 2} fontSize={6} textAnchor="end" fill={GOLD}>
        φ = {PHI.toFixed(5)}
      </text>
      <polyline points={points.join(" ")} fill="none" stroke={ACCENT} strokeWidth={1.2} />
    </svg>
  );
}

// Euclid's method as rectangles: each subtraction cuts a square off the
// rectangle a by b, until what's left is a square of the answer's size.
function Gcd({ get, history, step }: Part) {
  const a = get("a");
  const b = get("b");
  let a0 = 0;
  let b0 = 0;
  for (let i = 0; i <= 60; i++) {
    const s = Math.round((i / 60) * step);
    a0 = Math.max(a0, history("a", s));
    b0 = Math.max(b0, history("b", s));
  }
  a0 = Math.max(a0, a);
  b0 = Math.max(b0, b);
  if (a0 <= 0 || b0 <= 0) return null;
  const squares: { x: number; y: number; side: number }[] = [];
  let x = 0;
  let y = 0;
  let w = a0;
  let h = b0;
  while (w !== h && squares.length < 500) {
    if (w > h && w - h >= a) {
      squares.push({ x, y, side: h });
      x += h;
      w -= h;
    } else if (h > w && h - w >= b) {
      squares.push({ x, y, side: w });
      y += w;
      h -= w;
    } else break;
  }
  const scale = 100 / Math.max(a0, b0);
  return (
    <svg className="visual" viewBox={`-4 -14 108 ${b0 * scale + 18}`} aria-label="Euclid's method as squares cut from a rectangle">
      <text x={0} y={-5} fontSize={7} fill={TEXT}>
        a = {a}, b = {b}
        {a === b && a > 0 ? `: the answer is ${a}` : ""}
      </text>
      {squares.map((sq, i) => (
        <rect key={i} x={sq.x * scale} y={sq.y * scale} width={sq.side * scale} height={sq.side * scale} fill={i % 2 ? "#b58863" : "#f0d9b5"} stroke="#161512" strokeWidth={0.4} />
      ))}
      <rect x={x * scale} y={y * scale} width={Math.max(a, 0) * scale} height={Math.max(b, 0) * scale} fill="rgba(54, 146, 231, 0.35)" stroke={ACCENT} strokeWidth={0.8} />
    </svg>
  );
}

// The quarter circle filling up, row by row, the way the program counts it.
function Pi({ get }: { get: (name: string) => number }) {
  const r = get("r");
  const y = get("y");
  const x = get("x");
  if (r <= 0 || r > 60) return null;
  const rows: number[] = [];
  for (let row = 0; row < r; row++) {
    let room = r * r - row * row - row;
    let width = 0;
    while (room > 0) {
      room -= 2 * width + 2;
      width++;
    }
    rows.push(row < y ? width : row === y ? Math.min(x, width) : 0);
  }
  const size = 100 / r;
  return (
    <svg className="visual" viewBox="-4 -14 108 118" aria-label="The squares counted inside a quarter circle">
      <text x={0} y={-5} fontSize={7} fill={TEXT}>
        inside = {get("inside")}, 100 × π ≈ 314
      </text>
      <rect x={0} y={0} width={100} height={100} fill="#262421" />
      {rows.map((width, row) => width > 0 && <rect key={row} x={0} y={100 - (row + 1) * size} width={width * size} height={size} fill={ACCENT} opacity={0.75} />)}
      <path d="M 0 0 A 100 100 0 0 1 100 100" fill="none" stroke={GOLD} strokeWidth={0.8} />
    </svg>
  );
}

// The Turing machine's tape: left holds the cells left of the head, nearest
// first, and right holds the head's cell and the cells to its right.
function Beaver({ get }: { get: (name: string) => number }) {
  const cells: number[] = [];
  for (let i = 0; i < 13; i++) cells.push(get(`tape[${i}]`));
  const head = get("head");
  const state = get("state");
  const names = ["halted", "A", "B", "C"];
  return (
    <svg className="visual" viewBox="-2 -14 106 40" aria-label="The Turing machine's tape">
      <text x={0} y={-5} fontSize={7} fill={TEXT}>
        state {names[state] ?? state}, step {get("steps")}
      </text>
      {cells.map((cell, i) => (
        <g key={i}>
          <rect x={i * 7.6} y={0} width={7} height={9} fill={cell ? GOLD : "#262421"} stroke={i === head ? ACCENT : "#404040"} strokeWidth={i === head ? 1.2 : 0.5} />
          <text x={i * 7.6 + 3.5} y={6.6} fontSize={5.5} textAnchor="middle" fill={cell ? "#161512" : TEXT}>
            {cell}
          </text>
        </g>
      ))}
      <text x={head * 7.6 + 3.5} y={17} fontSize={6} textAnchor="middle" fill={ACCENT}>
        ▲ head
      </text>
    </svg>
  );
}

// The range low to high closing in on the secret.
function Search({ get, history, step }: Part) {
  const secret = get("secret");
  const low = get("low");
  const high = get("high");
  let top = high;
  for (let i = 0; i <= 40; i++) top = Math.max(top, history("high", Math.round((i / 40) * step)));
  if (top <= 0) return null;
  const at = (v: number) => (Math.min(Math.max(v, 0), top) / top) * 100;
  return (
    <svg className="visual" viewBox="-4 -14 108 36" aria-label="The range low to high around the secret">
      <text x={0} y={-5} fontSize={6} fill={TEXT}>
        low {low}, high {high}, secret {secret}
      </text>
      <line x1={0} x2={100} y1={8} y2={8} stroke="#404040" strokeWidth={1} />
      <rect x={at(low)} y={3} width={Math.max(at(high) - at(low), 0.6)} height={10} fill="rgba(54, 146, 231, 0.45)" stroke={ACCENT} strokeWidth={0.6} />
      <line x1={at(secret)} x2={at(secret)} y1={1} y2={15} stroke={GOLD} strokeWidth={0.8} />
      <text x={0} y={20} fontSize={5} fill={TEXT}>
        0
      </text>
      <text x={100} y={20} fontSize={5} textAnchor="end" fill={TEXT}>
        {top}
      </text>
    </svg>
  );
}

// The x, y path so far, for the machine view where no king draws it. Points
// are kept between frames so each frame only reads the new steps.
function Path({ history, step, from = 0 }: Pick<Part, "history" | "step" | "from">) {
  const cache = useRef({ from: -1, step: 0, points: [] as number[] });
  if (cache.current.from !== from || step < cache.current.step) {
    cache.current = { from, step: from, points: [history("x", from), history("y", from)] };
  }
  const { points } = cache.current;
  for (let s = cache.current.step + 1; s <= step; s++) {
    const x = history("x", s);
    const y = history("y", s);
    if (x !== points[points.length - 2] || y !== points[points.length - 1]) points.push(x, y);
  }
  cache.current.step = Math.max(step, from);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < points.length; i += 2) {
    minX = Math.min(minX, points[i]);
    maxX = Math.max(maxX, points[i]);
    minY = Math.min(minY, points[i + 1]);
    maxY = Math.max(maxY, points[i + 1]);
  }
  const size = Math.max(maxX - minX, maxY - minY, 1);
  const pad = size * 0.06;
  const line = points.map((v, i) => (i % 2 ? maxY - v : v - minX)).join(" ");
  const last = points.length - 2;
  return (
    <svg className="visual" viewBox={`${-pad} ${-pad} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad}`} aria-label="The path drawn so far">
      <polyline points={line} fill="none" stroke={ACCENT} strokeWidth={size / 120} strokeLinejoin="round" />
      <circle cx={points[last] - minX} cy={maxY - points[last + 1]} r={size / 50} fill={GOLD} />
    </svg>
  );
}

// An array as bars, one per item. `active` is the item being read or written.
export function ArrayBars({ name, values, active, top }: { name: string; values: number[]; active?: number; top: number }) {
  const width = 100 / values.length;
  const low = Math.min(0, ...values);
  const span = Math.max(top - low, 1);
  const zero = 40 * (top / span);
  return (
    <svg className="visual array" viewBox={`-4 -12 108 ${values.length <= 16 ? 62 : 56}`} aria-label={`The items of ${name}`}>
      <text x={0} y={-4} fontSize={6} fill={TEXT}>
        {name}
      </text>
      {values.map((v, k) => {
        const h = (40 * Math.abs(v)) / span;
        return (
          <g key={k}>
            <rect x={k * width + width * 0.1} y={v >= 0 ? zero - h : zero} width={width * 0.8} height={Math.max(h, 0.4)} fill={k === active ? GOLD : ACCENT} opacity={0.85} />
            {values.length <= 16 && (
              <text x={k * width + width / 2} y={47} fontSize={Math.min(5, width * 0.6)} textAnchor="middle" fill={k === active ? GOLD : TEXT}>
                {v}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
