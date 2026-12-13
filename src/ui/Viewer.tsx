import { useEffect, useMemo, useRef, useState } from "react";
import { legalMoves } from "../chess/rules";
import { formatProgram, type Program } from "../lang/machine";
import { UNIT } from "../sim/stage";
import { Timeline } from "../sim/timeline";
import BoardView, { type Bounds, type Guide } from "./BoardView";
import Confetti from "./Confetti";

const SPEEDS = [1, 4, 16, 64, 256, 1024, 4096, 16384, 65536];
const FLASH_MS = 1600;
const SHAKE_MS = 500;
const LOOP_PAUSE_MS = 4000;
const MIN_FIT_SIZE = 24;

type Props = {
  program: Program;
  autoplay?: boolean;
  initialSpeed?: number;
  compact?: boolean;
  showRaw?: boolean;
  // Keep the whole trail in view instead of following the king.
  autoFit?: boolean;
  loop?: boolean;
  scale?: number;
  guides?: Guide[];
  readout?: (values: Record<string, number>) => string;
  onLine?: (line: number | undefined) => void;
};

const format = (n: number) => n.toLocaleString("en-US");

export default function Viewer({
  program,
  autoplay = false,
  initialSpeed = 64,
  compact = false,
  showRaw = false,
  autoFit = false,
  loop = false,
  scale,
  guides,
  readout,
  onLine,
}: Props) {
  const timeline = useMemo(() => new Timeline(program), [program]);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(autoplay);
  const [speed, setSpeed] = useState(initialSpeed);
  const [generated, setGenerated] = useState(0);
  const [fit, setFit] = useState<Bounds & { key: number }>();
  const [endedAt, setEndedAt] = useState(0);
  const [now, setNow] = useState(0);
  const plyRef = useRef(0);

  useEffect(() => {
    plyRef.current = 0;
    setPly(0);
    setPlaying(autoplay);
    setEndedAt(0);
  }, [timeline, autoplay]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let carry = 0;
    const tick = (time: number) => {
      const dt = Math.min(Math.max(time - last, 0), 100) / 1000;
      last = time;
      if (!timeline.finished) {
        timeline.extend(8);
        setGenerated(timeline.moves.length);
      }
      if (playing) {
        carry += speed * dt;
        const advance = Math.floor(carry);
        carry -= advance;
        const next = Math.min(plyRef.current + advance, timeline.moves.length);
        if (next !== plyRef.current) {
          plyRef.current = next;
          setPly(next);
        }
        if (next === timeline.moves.length && timeline.finished) {
          setPlaying(false);
          if (timeline.run.done) setEndedAt(performance.now());
        }
      }
      if (playing || !timeline.finished) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [timeline, playing, speed]);

  useEffect(() => {
    if (!endedAt || !loop) return;
    const timer = setTimeout(() => {
      plyRef.current = 0;
      setPly(0);
      setEndedAt(0);
      setPlaying(true);
    }, LOOP_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [endedAt, loop]);

  useEffect(() => {
    if (!endedAt) return;
    const timer = setInterval(() => setNow(performance.now()), 100);
    const stop = setTimeout(() => clearInterval(timer), FLASH_MS + 100);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [endedAt]);

  const seek = (target: number) => {
    const next = Math.max(0, Math.min(target, timeline.moves.length));
    plyRef.current = next;
    setPly(next);
  };

  const board = useMemo(() => timeline.boardAt(ply), [timeline, ply]);
  const total = timeline.moves.length;
  const atEnd = ply >= total && timeline.finished;
  const step = timeline.stepAt(ply);
  const values = atEnd ? timeline.values[timeline.values.length - 1] : timeline.values[Math.max(step - 1, 0)];
  const line = atEnd ? undefined : timeline.lines[step];
  const pc = atEnd ? undefined : timeline.pcs[step];
  const checkmate = atEnd && timeline.run.done;

  useEffect(() => onLine?.(line), [line, onLine]);

  const blackChoices = useMemo(() => {
    const before = ply % 2 === 0 ? ply - 1 : ply - 2;
    if (before < 1) return undefined;
    return legalMoves(timeline.boardAt(before), "b").length;
  }, [timeline, ply]);

  const trailBounds = useRef({ upTo: -1, minX: 0, maxX: 0, minY: 0, maxY: 0, timeline });
  const boundsUpTo = (end: number): Bounds => {
    let b = trailBounds.current;
    if (b.timeline !== timeline || end < b.upTo) {
      b = trailBounds.current = { upTo: -1, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, timeline };
    }
    for (let i = b.upTo + 1; i <= end; i++) {
      b.minX = Math.min(b.minX, timeline.trailX[i]);
      b.maxX = Math.max(b.maxX, timeline.trailX[i]);
      b.minY = Math.min(b.minY, timeline.trailY[i]);
      b.maxY = Math.max(b.maxY, timeline.trailY[i]);
    }
    b.upTo = end;
    return { minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY };
  };

  const fitToTrail = () => setFit({ ...boundsUpTo(ply), key: performance.now() });

  const autoBounds = autoFit ? boundsUpTo(ply) : undefined;
  const autoFitView = autoBounds && {
    minX: autoBounds.minX,
    minY: autoBounds.minY,
    maxX: Math.max(autoBounds.maxX, autoBounds.minX + MIN_FIT_SIZE),
    maxY: Math.max(autoBounds.maxY, autoBounds.minY + MIN_FIT_SIZE),
    key: ply,
  };
  const namedValues = Object.fromEntries(program.vars.map((name, i) => [name, values[i]]));

  const rawLines = useMemo(() => (showRaw ? formatProgram(program) : []), [program, showRaw]);
  const rawRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (pc !== undefined) rawRef.current?.children[pc]?.scrollIntoView({ block: "nearest" });
  }, [pc]);

  const shaking = endedAt > 0 && now - endedAt < SHAKE_MS;

  return (
    <div className={compact ? "viewer compact" : "viewer"}>
      <div className={shaking ? "viewer-board shake" : "viewer-board"}>
        <BoardView
          board={board}
          version={ply}
          trail={{ xs: timeline.trailX, ys: timeline.trailY, count: ply + 1 }}
          guides={guides}
          follow={playing && !autoFit ? board.kings.b : undefined}
          fit={autoFitView ?? fit}
          flashUntil={endedAt ? endedAt + FLASH_MS : 0}
          scale={scale ?? (compact ? 10 : 24)}
        />
        <Confetti burst={endedAt} />
        {readout && <div className="readout">{readout(namedValues)}</div>}
        {checkmate && <div className="banner">Checkmate: the program finished</div>}
      </div>

      <div className="controls">
        <button onClick={() => seek(0)} title="Back to start" aria-label="Back to start">
          ⏮
        </button>
        <button onClick={() => seek(ply - 1)} title="One move back" aria-label="One move back">
          ◀
        </button>
        <button className="play" onClick={() => (atEnd ? (seek(0), setPlaying(true)) : setPlaying(!playing))}>
          {playing ? "Pause" : atEnd ? "Replay" : "Play"}
        </button>
        <button onClick={() => seek(ply + 1)} title="One move forward" aria-label="One move forward">
          ▶
        </button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed">
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {format(s)} moves/s
            </option>
          ))}
        </select>
        <button onClick={fitToTrail}>Fit</button>
      </div>

      <input
        className="scrubber"
        type="range"
        min={0}
        max={Math.max(generated, total)}
        value={ply}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Timeline"
      />

      <div className="viewer-status">
        <span>
          Move {format(ply)} of {format(total)}
          {!timeline.finished && "…"}
        </span>
        {timeline.tooLong && <span className="warn">Stopped: the run is too long to play</span>}
        {!compact && blackChoices !== undefined && (
          <span className={blackChoices === 1 ? "good" : "warn"}>
            Black's last move: {blackChoices === 1 ? "its only legal move" : `${blackChoices} choices`}
          </span>
        )}
      </div>

      {!compact && (
        <div className="viewer-info">
          <table className="variables">
            <tbody>
              {program.vars.map((name, i) => {
                const axis = program.plot.indexOf(name);
                return (
                  <tr key={name} className={axis >= 0 ? "plotted" : ""}>
                    <td>{name}</td>
                    <td>{format(values[i])}</td>
                    <td className="muted">{axis === 0 ? "king column ÷ " + UNIT : axis === 1 ? "king row ÷ " + UNIT : "knight"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {showRaw && (
            <ol className="raw" ref={rawRef} start={0}>
              {rawLines.map((text, i) => (
                <li key={i} className={i === pc ? "running" : ""}>
                  {text}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}
