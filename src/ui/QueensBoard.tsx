import { smallQueenUrl } from "./pieces";

// A small board with a queen on each file at the rank its variable holds right
// now. Rank 0 means that file has no queen yet. Squares a queen attacks are
// tinted, and queens that attack each other stand on red.
export default function QueensBoard({ files, ranks }: { files: string[]; ranks: number[] }) {
  const n = files.length;
  const queens = ranks.flatMap((rank, file) => (rank >= 1 && rank <= n ? [{ file, rank }] : []));
  const attacks = (q: { file: number; rank: number }, file: number, rank: number) =>
    !(q.file === file && q.rank === rank) && (q.file === file || q.rank === rank || Math.abs(q.file - file) === Math.abs(q.rank - rank));
  const hit = (file: number, rank: number) => queens.some((q) => attacks(q, file, rank));
  const y = (rank: number) => n - rank;

  return (
    <svg className="queens-board" viewBox={`-0.6 0 ${n + 0.6} ${n + 0.6}`} aria-label="The queens the towers stand for, on a small board">
      {files.map((_, file) =>
        files.map((_, r) => {
          const rank = r + 1;
          return (
            <g key={`${file} ${rank}`}>
              <rect x={file} y={y(rank)} width={1} height={1} fill={(file + rank) % 2 ? "#f0d9b5" : "#b58863"} />
              {hit(file, rank) && <rect x={file} y={y(rank)} width={1} height={1} fill="rgba(224, 60, 60, 0.22)" />}
            </g>
          );
        }),
      )}
      {queens.map((q) => (
        <g key={q.file}>
          {hit(q.file, q.rank) && <rect x={q.file} y={y(q.rank)} width={1} height={1} fill="#c42b2b" />}
          <image href={smallQueenUrl} x={q.file} y={y(q.rank)} width={1} height={1} />
        </g>
      ))}
      {files.map((name, file) => (
        <text key={name} x={file + 0.5} y={n + 0.45} fontSize={0.38} textAnchor="middle" fill="#bababa">
          {name}
        </text>
      ))}
      {files.map((_, r) => (
        <text key={r} x={-0.3} y={y(r + 1) + 0.62} fontSize={0.38} textAnchor="middle" fill="#bababa">
          {r + 1}
        </text>
      ))}
    </svg>
  );
}
