import { useEffect, useState } from "react";
import type { Thumbnail } from "./thumbnails";

// Pictures are worked out in a background worker so long runs don't freeze the page.
let worker: Worker | undefined;
let nextId = 0;
const waiting = new Map<number, (result: Thumbnail) => void>();
const cache = new Map<string, Promise<Thumbnail>>();

function request(source: string, files?: string[]): Promise<Thumbnail> {
  const key = `${files?.join(",") ?? ""}\n${source}`;
  let result = cache.get(key);
  if (!result) {
    if (!worker) {
      worker = new Worker(new URL("./thumbnails.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: number; result: Thumbnail }>) => {
        waiting.get(data.id)?.(data.result);
        waiting.delete(data.id);
      };
    }
    const id = nextId++;
    result = new Promise((resolve) => waiting.set(id, resolve));
    worker.postMessage({ id, source, files });
    cache.set(key, result);
  }
  return result;
}

function useThumbnail(source: string, files?: string[]) {
  const [result, setResult] = useState<Thumbnail>();
  useEffect(() => {
    let live = true;
    request(source, files).then((r) => live && setResult(r));
    return () => {
      live = false;
    };
  }, [source, files]);
  return result;
}

export default function PathPicture({ source }: { source: string }) {
  const result = useThumbnail(source);
  if (!result || !("points" in result)) return <div className="path-picture" aria-hidden="true" />;
  const { points } = result;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const size = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY, 1);
  const pad = size * 0.08;
  const [endX, endY] = points[points.length - 1];

  return (
    <svg className="path-picture" viewBox={`${minX - pad} ${minY - pad} ${size + 2 * pad} ${size + 2 * pad}`} aria-hidden="true">
      <polyline points={points.join(" ")} fill="none" vectorEffect="non-scaling-stroke" />
      <circle cx={endX} cy={endY} r={size * 0.03} />
    </svg>
  );
}

// A small board with a queen on each file, at the rank the program ends with.
export function QueensPicture({ source, files }: { source: string; files: string[] }) {
  const result = useThumbnail(source, files);
  if (!result || !("ranks" in result)) return <div className="path-picture" aria-hidden="true" />;
  const n = files.length;

  return (
    <svg className="path-picture" viewBox={`-1 -1 ${n + 2} ${n + 2}`} aria-hidden="true">
      {files.flatMap((_, x) =>
        files.map((_, y) => <rect key={`${x} ${y}`} x={x} y={y} width={1} height={1} fill={(x + y) % 2 ? "#b58863" : "#f0d9b5"} />),
      )}
      {result.ranks.map((rank, x) => (
        <text key={x} x={x + 0.5} y={n - rank + 0.78} fontSize={0.85} textAnchor="middle" fill="#161512">
          ♛
        </text>
      ))}
    </svg>
  );
}
