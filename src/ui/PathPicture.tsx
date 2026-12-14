import { useMemo } from "react";
import { compile } from "../lang/compile";
import { initialState, step } from "../lang/machine";

function tracePath(source: string) {
  const program = compile(source);
  const [xName, yName] = program.plot;
  const state = initialState(program);
  const read = () => [state.regs[xName] ?? 0, -(state.regs[yName] ?? 0)];
  const points = [read()];
  while (!state.halted && state.steps < 5_000_000) {
    step(program, state);
    const [x, y] = read();
    const [lastX, lastY] = points[points.length - 1];
    if (x !== lastX || y !== lastY) points.push([x, y]);
  }
  return points;
}

export default function PathPicture({ source }: { source: string }) {
  const points = useMemo(() => tracePath(source), [source]);
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const size = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY, 1);
  const pad = size * 0.08;
  const [endX, endY] = points[points.length - 1];

  return (
    <svg
      className="path-picture"
      viewBox={`${minX - pad} ${minY - pad} ${size + 2 * pad} ${size + 2 * pad}`}
      aria-hidden="true"
    >
      <polyline points={points.join(" ")} fill="none" vectorEffect="non-scaling-stroke" />
      <circle cx={endX} cy={endY} r={size * 0.03} />
    </svg>
  );
}

// A small board with a queen on each file, at the rank the program ends with.
export function QueensPicture({ source, files }: { source: string; files: string[] }) {
  const ranks = useMemo(() => {
    const program = compile(source);
    const state = initialState(program);
    while (!state.halted && state.steps < 5_000_000) step(program, state);
    return files.map((file) => state.regs[file]);
  }, [source, files]);
  const n = files.length;

  return (
    <svg className="path-picture" viewBox={`-1 -1 ${n + 2} ${n + 2}`} aria-hidden="true">
      {files.flatMap((_, x) =>
        files.map((_, y) => <rect key={`${x} ${y}`} x={x} y={y} width={1} height={1} fill={(x + y) % 2 ? "#b58863" : "#f0d9b5"} />),
      )}
      {ranks.map((rank, x) => (
        <text key={x} x={x + 0.5} y={n - rank + 0.78} fontSize={0.85} textAnchor="middle" fill="#161512">
          ♛
        </text>
      ))}
    </svg>
  );
}
