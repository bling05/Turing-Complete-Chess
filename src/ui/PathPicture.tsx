import { useMemo } from "react";
import { compile } from "../lang/compile";
import { initialState, step } from "../lang/machine";

function tracePath(source: string) {
  const program = compile(source);
  const [xName, yName] = program.plot;
  const state = initialState(program);
  const read = () => [state.regs[xName] ?? 0, -(state.regs[yName] ?? 0)];
  const points = [read()];
  while (!state.halted && state.steps < 1_000_000) {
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
