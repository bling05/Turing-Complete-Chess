import { useEffect, useMemo, useRef, useState } from "react";
import { inCheck, isAttacked, legalMoves } from "../chess/rules";
import { formatProgram, slot, type Program } from "../lang/machine";
import { MachineRun } from "../sim/machineRun";
import type { Run } from "../sim/run";
import { UNIT } from "../sim/stage";
import { counterSquare, ProgramRun } from "../sim/programRun";
import { Timeline, type View } from "../sim/timeline";
import BoardView, { type Bounds, type Guide, type Heat, type Hover, type Highlight, type Slide } from "./BoardView";
import { assembleAnimation, buildAnimation, type Build, type Position } from "./building";
import { clipType, download, recordClip } from "./clip";
import Confetti from "./Confetti";
import Visual, { ArrayBars, NEEDS, type VisualKind } from "./Visual";
import Rulebook from "./Rulebook";
import { linesAt, linkedOutlines } from "./codeLinks";
import { graphRole, machineRole } from "./pieceRoles";
import { playSound, unlockSound, type Sound } from "./sounds";
import { endBounds, machineBounds, machineClose, machineParts, machineStart, registerValue } from "./machineParts";

const SPEEDS = [1, 4, 16, 64, 256, 1024, 4096, 16384, 65536];
const FLASH_MS = 1600;
const SHAKE_MS = 500;
const LOOP_PAUSE_MS = 4000;
const MIN_FIT_SIZE = 24;
const GLIDE_MS = 900;
// Viewers narrower than this many pixels open on fewer towers.
const NARROW = 600;
// The highest row in view while a small viewer opens close up.
const OPENING_TOP = 13;
// The graph view opens on this many squares around the king.
const GRAPH_START = 11;
// Faster than this, single moves are too quick to slide or to hear.
const MAX_SINGLE_SPEED = 16;
const SLIDE_MS = 220;
// The last move waits a beat, then plays at this pace whatever the speed.
const LAST_HOLD_MS = 800;
const LAST_SLIDE_MS = 500;
const SOUND_KEY = "sound";
// A clip plays the whole run in about this long, then stays on the ending for a bit.
const CLIP_SECONDS = 10;
const CLIP_MIN_SPEED = 2;
const CLIP_ENDING_MS = 3000;
const ROLE_WIDTH = 220;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const LAYERS = {
  trail: "Trail",
  grid: "Unit grid",
  axes: "Axis labels",
  heat: "Heat map",
  parts: "Parts",
  rays: "Rays",
  build: "Building animation",
  step: "Code line",
  forced: "Why moves are forced",
};
type Layer = keyof typeof LAYERS;
const VIEW_LAYERS: Record<View, Layer[]> = {
  graph: ["trail", "grid", "axes", "heat", "build", "step", "forced"],
  machine: ["parts", "rays", "build", "step", "forced"],
};
const VIEW_NAMES: Record<View, string> = { graph: "Graph", machine: "Machine" };

type Props = {
  program: Program;
  // The same code compiled for the machine view, when it can run there.
  machine?: Program;
  // Keep the machine's instructions on the board, or say why they can't be.
  stored?: boolean;
  storedReason?: string;
  view?: View;
  onViewChange?: (view: View) => void;
  // The code the program was compiled from, for the code line layer.
  source?: string;
  autoplay?: boolean;
  initialSpeed?: number;
  compact?: boolean;
  // Small viewers only assemble the board when asked, and only before the first run.
  assemble?: boolean;
  showRaw?: boolean;
  // Keep the whole trail in view instead of following the king.
  autoFit?: boolean;
  loop?: boolean;
  scale?: number;
  guides?: Guide[];
  readout?: (values: Record<string, number>) => string;
  // A picture of what this example works out, drawn over the board's corner.
  visual?: VisualKind;
  onLine?: (line: number | undefined) => void;
  // A line of code to light up on the board.
  hoverLine?: number;
  // The lines of code behind the step under the pointer.
  onHoverLines?: (lines: number[]) => void;
  // Called when the program starts from its first move, and when it has played right through.
  onStart?: () => void;
  onEnd?: (moves: number, stalemate: boolean) => void;
  onClip?: () => void;
  // Changing this plays the program from the start.
  playKey?: number;
  // Changing this frames the new program even if the person moved the camera.
  fitKey?: number;
};

const format = (n: number) => n.toLocaleString("en-US");
const SPARK_POINTS = 48;

// A small line of one variable's history up to `end`.
function Sparkline({ timeline, index, end }: { timeline: Timeline; index: number; end: number }) {
  const count = Math.min(end + 1, SPARK_POINTS);
  const values = Array.from({ length: count }, (_, i) => timeline.valueAt(Math.round((i * end) / Math.max(count - 1, 1)), index));
  const low = Math.min(...values);
  const high = Math.max(...values);
  const points = values.map((v, i) => `${(i / Math.max(count - 1, 1)) * 60},${16 - ((v - low) / Math.max(high - low, 1)) * 14}`);
  return (
    <svg className="sparkline" viewBox="0 0 60 18" aria-hidden="true">
      <polyline points={points.join(" ")} />
    </svg>
  );
}

// The sound of the move that led to `ply`.
function soundAt(timeline: Timeline, ply: number): Sound {
  if (ply === timeline.moves.length && timeline.run.done) return timeline.run.machine.stalemate ? "stalemate" : "checkmate";
  return inCheck(timeline.boardAt(ply), "b") ? "check" : "move";
}

const LOG_MOVES = 10;

// The latest moves, White and Black side by side. Clicking one goes to it.
function MoveLog({ start, end, text, onPick }: { start: number; end: number; text: Map<number, string>; onPick: (ply: number) => void }) {
  const rows = [];
  for (let white = start - (start % 2); white < end; white += 2) {
    const cell = (i: number) =>
      i < end ? (
        <button className={i === end - 1 ? "current" : undefined} onClick={() => onPick(i)}>
          {text.get(i)}
        </button>
      ) : (
        <span />
      );
    rows.push(
      <li key={white}>
        <span className="muted">{format(white / 2 + 1)}.</span>
        {cell(white)}
        {cell(white + 1)}
      </li>,
    );
  }
  return (
    <div className="moves">
      <h3>Moves</h3>
      {rows.length ? <ol>{rows}</ol> : <p className="muted">No moves yet.</p>}
    </div>
  );
}

// The step just before the first instruction after the plot line, so a
// drawing of the path skips the setup.
function pathStart(timeline: Timeline) {
  const { plotLine } = timeline.program;
  if (plotLine === undefined) return 0;
  for (let s = 1; s < timeline.steps; s++) if (timeline.lines.at(s) > plotLine) return s - 1;
  return 0;
}

export default function Viewer({
  program: graphProgram,
  machine,
  stored = false,
  storedReason,
  view: requestedView = "graph",
  onViewChange,
  source,
  autoplay = false,
  initialSpeed = 64,
  compact = false,
  assemble = !compact,
  showRaw = false,
  autoFit = false,
  loop = false,
  scale,
  guides,
  readout,
  visual,
  onLine,
  hoverLine,
  onHoverLines,
  onStart,
  onEnd,
  onClip,
  playKey = 0,
  fitKey = 0,
}: Props) {
  const view = machine ? requestedView : "graph";
  const program = view === "graph" ? graphProgram : machine!;
  const timeline = useMemo(() => new Timeline(program, view, stored), [program, view, stored]);
  const machineRun = timeline.run instanceof MachineRun ? timeline.run : undefined;
  const [requestedPly, setPly] = useState(0);
  // A new program can render once before the reset below, with a move number past its end.
  const ply = Math.min(requestedPly, timeline.moves.length);
  const [playing, setPlaying] = useState(autoplay);
  const [speed, setSpeed] = useState(initialSpeed);
  const [generated, setGenerated] = useState(0);
  const [fit, setFit] = useState<Bounds & { key: number; glide?: number }>();
  // Small boards always follow the king; full ones only when asked.
  const [following, setFollowing] = useState(false);
  const [endedAt, setEndedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [layers, setLayers] = useState<Record<Layer, boolean>>({
    trail: true,
    grid: false,
    axes: false,
    heat: false,
    parts: true,
    rays: true,
    build: !reducedMotion(),
    step: false,
    forced: false,
  });
  const shown = (layer: Layer) => layers[layer] && VIEW_LAYERS[view].includes(layer);
  const showForced = layers.forced;
  const layersRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!layersRef.current?.contains(e.target as Node)) layersRef.current?.removeAttribute("open");
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  const plyRef = useRef(0);
  // When the wait before the last move, or the move itself, is over.
  const lastMoveTimer = useRef(0);
  // Nothing has been skipped since the first move.
  const unbroken = useRef(true);
  const [slide, setSlide] = useState<Slide & { ply: number }>();
  // Slides the piece that moves between `ply` and the move before or after it.
  const slideTo = (ply: number, delta: 1 | -1, ms: number) => {
    if (reducedMotion()) return;
    const { from, to } = timeline.moves.at(delta > 0 ? ply - 1 : ply);
    setSlide({ ...(delta > 0 ? { from, to } : { from: to, to: from }), start: performance.now(), ms, ply });
  };

  const [soundOn, setSoundOn] = useState(() => localStorage.getItem(SOUND_KEY) === "on");
  const sound = soundOn && !compact;
  useEffect(() => {
    if (!sound) return;
    window.addEventListener("pointerdown", unlockSound);
    window.addEventListener("keydown", unlockSound);
    return () => {
      window.removeEventListener("pointerdown", unlockSound);
      window.removeEventListener("keydown", unlockSound);
    };
  }, [sound]);
  const toggleSound = () => {
    localStorage.setItem(SOUND_KEY, soundOn ? "off" : "on");
    setSoundOn(!soundOn);
    if (!soundOn) unlockSound();
  };

  // The machine position on screen before this program replaced it.
  const shownPosition = useRef<Position>(undefined);
  // Which loaded programs have been seen in which view. The first time, the whole board is assembled.
  const seen = useRef(new Set<string>());
  const seenKey = `${fitKey} ${view}`;
  const loaded = useRef<number>(undefined);
  const fullBuild = useMemo(() => {
    if (!layers.build || !assemble) return undefined;
    const board = timeline.boardAt(0);
    const now = performance.now();
    // Edits, and switching between Machine and Program, only move what changes.
    const before = shownPosition.current;
    if (before && machineRun && loaded.current === fitKey) return buildAnimation(before, { run: machineRun, board }, now);
    return seen.current.has(seenKey) ? undefined : assembleAnimation(board, now, machineRun);
  }, [timeline]);
  useEffect(() => {
    seen.current.add(seenKey);
    loaded.current = fitKey;
  }, [seenKey, fitKey]);
  const [skipped, setSkipped] = useState<Build>();
  const build = fullBuild === skipped ? undefined : fullBuild;
  const [opened, setOpened] = useState<Build>();
  const opening = compact && build !== undefined && build !== opened;

  useEffect(() => {
    if (!build || !sound) return;
    const at = (ms: number, sound: Sound) => setTimeout(() => playSound(sound), build.start + ms - performance.now());
    const timers = [...build.landings.map((ms) => at(ms, "land")), ...build.thuds.slice(0, 7).map(({ time }) => at(time, "thud"))];
    return () => timers.forEach(clearTimeout);
  }, [build, sound]);

  const onStartRef = useRef(onStart);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onStartRef.current = onStart;
    onEndRef.current = onEnd;
  });
  useEffect(() => {
    plyRef.current = 0;
    unbroken.current = true;
    setPly(0);
    setGenerated(0);
    setPlaying(autoplay);
    setEndedAt(0);
  }, [timeline, autoplay]);

  useEffect(() => {
    if (!playKey) return;
    plyRef.current = 0;
    unbroken.current = true;
    setPly(0);
    setEndedAt(0);
    setPlaying(true);
  }, [playKey]);

  useEffect(() => {
    if (playing && plyRef.current === 0) onStartRef.current?.();
  }, [playing, playKey]);

  // Off-screen viewers stop generating and playing, so they don't slow the page.
  const rootRef = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const [clip, setClip] = useState<"preparing" | "recording">();
  const visible = onScreen || clip !== undefined;
  const recorder = useRef<ReturnType<typeof recordClip>>(undefined);
  const pace = clip === "recording" ? Math.max(timeline.moves.length / CLIP_SECONDS, CLIP_MIN_SPEED) : speed;
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(rootRef.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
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
      if (playing && !(build && time < build.end)) {
        const { length } = timeline.moves;
        const { done } = timeline.run;
        if (done && plyRef.current >= length - 1) {
          carry = 0;
          if (plyRef.current === length) {
            if (time >= lastMoveTimer.current) {
              setPlaying(false);
              setEndedAt(performance.now());
              if (unbroken.current) onEndRef.current?.(length, !!timeline.run.machine.stalemate);
              if (sound) playSound(soundAt(timeline, length));
              return;
            }
          } else if (!lastMoveTimer.current) {
            lastMoveTimer.current = time + Math.max(LAST_HOLD_MS, 1000 / pace);
          } else if (time >= lastMoveTimer.current) {
            lastMoveTimer.current = time + (reducedMotion() ? 0 : LAST_SLIDE_MS);
            plyRef.current = length;
            setPly(length);
            slideTo(length, 1, LAST_SLIDE_MS);
          }
        } else {
          lastMoveTimer.current = 0;
          carry += pace * dt;
          const advance = Math.floor(carry);
          carry -= advance;
          const next = Math.min(plyRef.current + advance, done ? length - 1 : length);
          if (next !== plyRef.current) {
            plyRef.current = next;
            setPly(next);
            if (pace <= MAX_SINGLE_SPEED) {
              slideTo(next, 1, Math.min(SLIDE_MS, 800 / pace));
              if (sound) playSound(soundAt(timeline, next), pace === MAX_SINGLE_SPEED ? 0.5 : 1);
            }
          }
          if (next === length && timeline.tooLong) setPlaying(false);
        }
      }
      if (playing || !timeline.finished) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [timeline, playing, pace, visible, sound, build]);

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
    lastMoveTimer.current = 0;
    unbroken.current = next === 0;
    setPly(next);
  };

  const startClip = () => {
    setSkipped(build);
    setPlaying(false);
    setEndedAt(0);
    seek(0);
    setClip("preparing");
  };

  const cancelClip = () => {
    recorder.current?.cancel();
    recorder.current = undefined;
    setClip(undefined);
    setPlaying(false);
  };
  useEffect(() => cancelClip, [timeline]);

  // The speed depends on how long the whole run is, so recording waits for it.
  useEffect(() => {
    if (clip !== "preparing" || !timeline.finished) return;
    if (timeline.tooLong) return cancelClip();
    recorder.current = recordClip(rootRef.current!.querySelector(".viewer-board")!, clipType!);
    setClip("recording");
    setPlaying(true);
  }, [clip, generated, timeline]);

  useEffect(() => {
    if (clip !== "recording" || !endedAt) return;
    const timer = setTimeout(async () => {
      const blob = await recorder.current?.finish();
      recorder.current = undefined;
      setClip(undefined);
      if (!blob) return;
      download(blob, "turing-complete-chess");
      onClip?.();
    }, CLIP_ENDING_MS);
    return () => clearTimeout(timer);
  }, [clip, endedAt]);

  const stepBy = (delta: 1 | -1) => {
    const next = ply + delta;
    if (next < 0 || next > timeline.moves.length) return;
    if (sound) playSound(delta > 0 ? soundAt(timeline, next) : "move");
    seek(next);
    slideTo(next, delta, SLIDE_MS);
  };

  const board = useMemo(() => timeline.boardAt(ply), [timeline, ply]);
  useEffect(() => {
    shownPosition.current = machineRun && { run: machineRun, board };
  });
  const total = timeline.moves.length;
  const atEnd = ply >= total && timeline.finished;
  const step = timeline.stepAt(ply);
  const values = timeline.valuesAt(atEnd ? timeline.steps - 1 : Math.max(Math.min(step, timeline.steps) - 1, 0));
  const line = atEnd || step >= timeline.lines.length ? undefined : timeline.lines.at(step);
  const pc = atEnd || step >= timeline.pcs.length ? undefined : timeline.pcs.at(step);
  const finished = atEnd && timeline.run.done;
  // While the last move is still sliding, it hasn't landed.
  const landed = finished && !playing;
  const stalemate = finished && timeline.run.machine.stalemate;

  useEffect(() => onLine?.(line), [line, onLine]);

  const blackChoices = useMemo(() => {
    const before = ply % 2 === 0 ? ply - 1 : ply - 2;
    if (before < 1) return undefined;
    return timeline.peek(before, (b) => legalMoves(b, "b").length);
  }, [timeline, ply]);

  const forcedHighlights = useMemo(() => {
    const king = board.kings.b;
    if (!showForced || !king) return undefined;
    const blackToMove = ply % 2 === 1;
    const targets = blackToMove ? legalMoves(board, "b").map((m) => m.to) : [];
    const result: Highlight[] = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const x = king.x + dx;
        const y = king.y + dy;
        if (dx === 0 && dy === 0) continue;
        if (targets.some((t) => t.x === x && t.y === y)) result.push({ x, y, color: "rgba(98, 153, 36, 0.8)", shape: "dot" });
        else if (board.get(x, y) || isAttacked(board, x, y, "w") || blackToMove)
          result.push({ x, y, color: "rgba(224, 60, 60, 0.35)", shape: "fill" });
      }
    }
    if (inCheck(board, "b")) result.push({ ...king, color: "rgba(255, 0, 0, 0.7)", shape: "ring" });
    return result;
  }, [board, ply, showForced]);

  const highlights = useMemo(() => {
    const last = ply > 0 ? timeline.moves.at(ply - 1) : undefined;
    const lastMove: Highlight[] = last ? [last.from, last.to].map((square) => ({ ...square, color: "rgba(155, 199, 0, 0.41)", shape: "fill" })) : [];
    return [...lastMove, ...(forcedHighlights ?? [])];
  }, [timeline, ply, forcedHighlights]);

  const trailBounds = useRef({ upTo: -1, minX: 0, maxX: 0, minY: 0, maxY: 0, timeline });
  const boundsUpTo = (end: number): Bounds => {
    let b = trailBounds.current;
    if (b.timeline !== timeline || end < b.upTo) {
      b = trailBounds.current = { upTo: -1, minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, timeline };
    }
    for (let i = b.upTo + 1; i <= end; i++) {
      b.minX = Math.min(b.minX, timeline.trailX.at(i));
      b.maxX = Math.max(b.maxX, timeline.trailX.at(i));
      b.minY = Math.min(b.minY, timeline.trailY.at(i));
      b.maxY = Math.max(b.maxY, timeline.trailY.at(i));
    }
    b.upTo = end;
    return { minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: b.maxY };
  };

  const heatCache = useRef({ upTo: -1, cells: new Map<string, number>(), max: 0, timeline });
  const heatUpTo = (end: number): Heat => {
    let h = heatCache.current;
    if (h.timeline !== timeline || end < h.upTo) h = heatCache.current = { upTo: -1, cells: new Map(), max: 0, timeline };
    for (let i = h.upTo + 1; i <= end; i++) {
      const key = Math.floor(timeline.trailX.at(i) / UNIT) + "," + Math.floor(timeline.trailY.at(i) / UNIT);
      const count = (h.cells.get(key) ?? 0) + 1;
      h.cells.set(key, count);
      h.max = Math.max(h.max, count);
    }
    h.upTo = end;
    return { cells: h.cells, max: h.max };
  };

  const sourceLines = useMemo(() => source?.split("\n"), [source]);
  const stepLabel = useMemo(() => {
    if (!shown("step") || pc === undefined) return undefined;
    const text = line && sourceLines?.[line - 1]?.trim();
    return text || formatProgram(program)[pc]?.trim();
  }, [layers.step, view, pc, line, sourceLines, program]);

  // The trail so far and every piece but the parked White king.
  // Once the person pans or zooms, the view stays where they put it until Fit.
  const [userCamera, setUserCamera] = useState(false);
  const graphBounds = () => {
    const b = boundsUpTo(ply);
    for (const { x, y } of board.pieces("w").filter((p) => p.piece.kind === "r")) {
      b.minX = Math.min(b.minX, x);
      b.maxX = Math.max(b.maxX, x);
      b.minY = Math.min(b.minY, y);
      b.maxY = Math.max(b.maxY, y);
    }
    return b;
  };
  const fitAll = () => {
    setFollowing(false);
    setUserCamera(false);
    setFit({ ...(machineRun ? machineBounds(machineRun) : graphBounds()), key: performance.now() });
  };

  const framed = useRef<string>(undefined);
  useEffect(() => {
    const edited = framed.current === seenKey;
    framed.current = seenKey;
    if (edited && (userCamera || !machineRun)) return;
    if (!machineRun) {
      if (compact || autoFit) return;
      const { x, y } = timeline.boardAt(0).kings.b!;
      setUserCamera(false);
      setFit({ minX: x - GRAPH_START, maxX: x + GRAPH_START, minY: y - GRAPH_START, maxY: y + GRAPH_START, key: performance.now() });
      return;
    }
    setUserCamera(false);
    // Small viewers hold still, since following the king
    // jumps around. They open close up if the board is being assembled.
    const width = rootRef.current!.clientWidth;
    const start = compact && !opening ? machineClose(machineRun, width) : machineStart(machineRun, opening ? (width < NARROW ? 2 : 4) : 6);
    setFit({ ...start, maxY: opening ? OPENING_TOP : start.maxY, key: performance.now(), glide: edited && build ? GLIDE_MS : 0 });
  }, [timeline, compact, seenKey]);

  // A small viewer pulls back a little as the last pieces land.
  useEffect(() => {
    if (!opening || !build || !machineRun) return;
    const left = build.end - performance.now();
    const pullBack = setTimeout(() => {
      if (!userCamera) setFit({ ...machineClose(machineRun, rootRef.current!.clientWidth), key: performance.now(), glide: GLIDE_MS });
    }, left - GLIDE_MS);
    const done = setTimeout(() => setOpened(build), left);
    return () => {
      clearTimeout(pullBack);
      clearTimeout(done);
    };
  }, [opening, build, userCamera]);

  // Brings the mate into view: both pieces if they fit, or else the queen's drop and then the king.
  const closing = timeline.run.done && ply >= total - 1 && !timeline.run.machine.stalemate;
  const pulledBack = useRef(false);
  useEffect(() => {
    if (!machineRun || userCamera) return;
    const glide = reducedMotion() ? 0 : GLIDE_MS;
    const width = rootRef.current!.clientWidth;
    const start = compact ? machineClose(machineRun, width) : machineStart(machineRun);
    if (closing) {
      const { queen, king } = endBounds(machineRun, board, start, width);
      const target = landed ? king : queen;
      if (target) setFit({ ...target, key: performance.now(), glide });
      pulledBack.current ||= !!target;
    } else if (pulledBack.current && ply === 0) {
      setFit({ ...start, key: performance.now() });
      pulledBack.current = false;
    }
  }, [closing, landed, ply === 0, timeline]);

  const parts = machineRun && machineParts(machineRun, board, ply, { parts: shown("parts"), rays: shown("rays"), pc, landed: landed || !finished });

  const autoBounds = autoFit && !userCamera ? boundsUpTo(ply) : undefined;
  const autoFitView = autoBounds && {
    minX: autoBounds.minX,
    minY: autoBounds.minY,
    maxX: Math.max(autoBounds.maxX, autoBounds.minX + MIN_FIT_SIZE),
    maxY: Math.max(autoBounds.maxY, autoBounds.minY + MIN_FIT_SIZE),
    key: ply,
  };
  // Largest size of each variable so far, to scale its gauge.
  const peaks = useRef({ upTo: 0, values: [] as number[], timeline });
  if (peaks.current.timeline !== timeline) peaks.current = { upTo: 0, values: [], timeline };
  for (let s = peaks.current.upTo; s < timeline.steps; s++) {
    program.vars.forEach((_, i) => (peaks.current.values[i] = Math.max(peaks.current.values[i] ?? 1, Math.abs(timeline.valueAt(s, i)))));
  }
  peaks.current.upTo = timeline.steps;

  // Pictures read values between lines of code, never half-way through one.
  const settledStep = atEnd ? timeline.steps - 1 : timeline.settled(Math.max(Math.min(step, timeline.steps) - 1, 0));
  const namedValues = Object.fromEntries(program.vars.map((name, i) => [name, values[i]]));

  const rawLines = useMemo(() => (showRaw ? formatProgram(program) : []), [program, showRaw]);
  const rawRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (pc !== undefined) rawRef.current?.children[pc + 1]?.scrollIntoView({ block: "nearest" });
  }, [pc]);

  const shaking = endedAt > 0 && !stalemate && now - endedAt < SHAKE_MS;

  // The array item the latest instruction touched, kept while helpers work.
  const touched = useRef<{ timeline: Timeline; reg?: string }>({ timeline });
  if (touched.current.timeline !== timeline) touched.current = { timeline };
  const instr = pc === undefined ? undefined : program.instrs[pc];
  if (instr && "reg" in instr && instr.reg.endsWith("]")) touched.current.reg = instr.reg;
  const arrayTops = useRef(new Map<string, number>());
  const arrays = (program.arrays ?? []).slice(0, 2).map(({ name, size }) => {
    const values = Array.from({ length: size }, (_, k) => timeline.valueAt(settledStep, program.vars.indexOf(slot(name, k))));
    const top = Math.max(arrayTops.current.get(name) ?? 1, ...values);
    arrayTops.current.set(name, top);
    const active = touched.current.reg?.startsWith(`${name}[`) && !atEnd ? Number(touched.current.reg.slice(name.length + 1, -1)) : undefined;
    return { name, values, top, active };
  });

  const [hover, setHover] = useState<Hover>();
  const role = hover && !(ply === 0 && build && performance.now() < build.end) ? (machineRun ? machineRole(machineRun, board, hover) : graphRole(timeline.run as Run, board, hover)) : undefined;
  const hoverLines = hover && onHoverLines ? linesAt(timeline.run, hover).join() : "";
  useEffect(() => onHoverLines?.(hoverLines ? hoverLines.split(",").map(Number) : []), [hoverLines, onHoverLines]);
  const linked = hoverLine === undefined ? [] : linkedOutlines(timeline.run, board, hoverLine);
  const boardSize = rootRef.current?.firstElementChild?.getBoundingClientRect();

  const notes = useRef({ timeline, cache: new Map<number, string>() });
  if (notes.current.timeline !== timeline || notes.current.cache.size > 20_000) notes.current = { timeline, cache: new Map() };
  const logStart = Math.max(ply - LOG_MOVES * 2 + (ply % 2 === 0 ? 0 : 1), 0);
  if (!compact) timeline.describe(logStart, ply, notes.current.cache);

  return (
    <div ref={rootRef} className={compact ? "viewer compact" : "viewer"}>
      <div className={shaking ? "viewer-board shake" : "viewer-board"}>
        <BoardView
          board={board}
          version={ply}
          trail={shown("trail") ? { xs: timeline.trailX.data, ys: timeline.trailY.data, count: ply + 1, unit: UNIT } : undefined}
          guides={view === "graph" ? guides : undefined}
          graph={shown("grid") || shown("axes") || shown("heat") ? { unit: UNIT, grid: layers.grid, axes: layers.axes ? program.plot : undefined } : undefined}
          heat={shown("heat") ? heatUpTo(ply) : undefined}
          outlines={[...(parts?.outlines ?? []), ...linked]}
          dotsBelow={machineRun instanceof ProgramRun ? 10 : undefined}
          rays={parts?.rays}
          label={stepLabel}
          highlights={highlights}
          follow={(compact ? !machineRun && (playing || atEnd) : following) && !autoFit ? (machineRun instanceof ProgramRun ? counterSquare(board, machineRun.stations.length) : board.kings.b) : undefined}
          fit={autoFitView ?? fit}
          build={ply === 0 ? build : undefined}
          slide={slide?.ply === ply ? slide : undefined}
          onCamera={() => setUserCamera(true)}
          onHover={setHover}
          flashUntil={endedAt && !stalemate ? endedAt + FLASH_MS : 0}
          scale={scale ?? (compact ? 10 : 24)}
          zoomSlider={!compact}
        />
        {role && hover && boardSize && (
          <div
            className="piece-role"
            style={{
              left: Math.max(Math.min(hover.left + 14, boardSize.width - ROLE_WIDTH - 8), 8),
              ...(hover.top > boardSize.height / 2 ? { bottom: boardSize.height - hover.top + 14 } : { top: hover.top + 14 }),
              width: ROLE_WIDTH,
            }}
          >
            <strong>{role.title}</strong>
            {role.job}
          </div>
        )}
        <Confetti burst={stalemate ? 0 : endedAt} />
        {readout && view === "graph" && <div className="readout">{readout(namedValues)}</div>}
        {visual && !opening && (visual !== "path" || view !== "graph") && NEEDS[visual].every((name) => program.vars.includes(name)) && (
          <Visual
            kind={visual}
            get={(name) => timeline.valueAt(settledStep, program.vars.indexOf(name))}
            history={(name, s) => timeline.valueAt(timeline.settled(Math.min(Math.max(s, 0), timeline.steps - 1)), program.vars.indexOf(name))}
            step={settledStep}
            from={visual === "path" ? pathStart(timeline) : 0}
            size={(name) => program.arrays?.find((a) => a.name === name)?.size ?? 0}
            done={atEnd && timeline.finished}
          />
        )}
        {!visual && arrays.length > 0 && (
          <div className="array-bars">
            {arrays.map((a) => (
              <ArrayBars key={a.name} {...a} />
            ))}
          </div>
        )}
        {landed && <div className="banner">{timeline.run.machine.error ? `Stopped: ${timeline.run.machine.error}` : stalemate ? "Stalemate!" : "Checkmate!"}</div>}
      </div>

      {clip ? (
        <div className="controls">
          <button onClick={cancelClip}>Cancel</button>
          <progress max={Math.max(total, 1)} value={clip === "recording" ? ply : undefined} aria-label="Clip progress" />
          <span className="muted small">{clip === "recording" ? "Recording. Keep this tab open." : "Getting the moves ready."}</span>
        </div>
      ) : (
      <div className="controls">
        <button onClick={() => seek(0)} title="Back to start" aria-label="Back to start">
          ⏮
        </button>
        <button onClick={() => stepBy(-1)} title="One move back" aria-label="One move back">
          ◀
        </button>
        <button className="play" onClick={() => {
            setSkipped(build);
            if (atEnd) seek(0);
            setPlaying(atEnd || !playing);
          }}>
          {playing ? "Pause" : atEnd ? "Replay" : "Play"}
        </button>
        <button onClick={() => stepBy(1)} title="One move forward" aria-label="One move forward">
          ▶
        </button>
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label="Speed">
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {format(s)} moves/s
            </option>
          ))}
        </select>
        {!compact && (
          <button className="sound" onClick={toggleSound} aria-pressed={soundOn} aria-label="Sound" title={soundOn ? "Turn sound off" : "Turn sound on"}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
              <path d={soundOn ? "M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" : "M16 9.5l5 5M21 9.5l-5 5"} />
            </svg>
          </button>
        )}
        <button onClick={fitAll}>Fit</button>
        {!compact && (
          <button className={following ? "active" : ""} aria-pressed={following} title={machineRun instanceof ProgramRun ? "Keep the program counter in view" : "Keep the king in view"} onClick={() => setFollowing(!following)}>
            Follow
          </button>
        )}
        {!compact && machine && (
          <div className="view-switch" role="group" aria-label="View">
            {(["graph", "machine"] as View[]).map((v) => (
              <button key={v} className={v === view ? "active" : ""} aria-pressed={v === view} onClick={() => onViewChange?.(v)}>
                {VIEW_NAMES[v]}
              </button>
            ))}
          </div>
        )}
        {!compact && clipType && (
          <button onClick={startClip} disabled={timeline.tooLong} title="Save a short video of this run">
            Save clip
          </button>
        )}
        {!compact && (
          <details className="layers" ref={layersRef}>
            <summary>Layers</summary>
            <div className="layers-menu">
              {VIEW_LAYERS[view].map((key) => (
                <label key={key}>
                  <input type="checkbox" checked={layers[key]} onChange={(e) => setLayers({ ...layers, [key]: e.target.checked })} />
                  {LAYERS[key]}
                </label>
              ))}
            </div>
          </details>
        )}
      </div>
      )}

      <input
        className="scrubber"
        type="range"
        min={0}
        max={Math.max(generated, total)}
        value={ply}
        disabled={clip !== undefined}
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
              {(program.arrays ?? []).map(({ name, size }) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td colSpan={3} className="array-values">
                    [{Array.from({ length: size }, (_, k) => format(values[program.vars.indexOf(slot(name, k))])).join(", ")}]
                  </td>
                </tr>
              ))}
              {program.vars.map((name, i) => {
                if (name.endsWith("]")) return null;
                const axis = view === "graph" ? program.plot.indexOf(name) : -1;
                const station = machineRun?.station(name);
                return (
                  <tr key={name} className={axis >= 0 ? "plotted" : ""}>
                    <td>{name}</td>
                    <td>{format(values[i])}</td>
                    <td>
                      <Sparkline timeline={timeline} index={i} end={atEnd ? timeline.steps - 1 : Math.max(Math.min(step, timeline.steps) - 1, 0)} />
                    </td>
                    <td className="muted">
                      {axis === 0 ? (
                        "king column ÷ " + UNIT
                      ) : axis === 1 ? (
                        "king row ÷ " + UNIT
                      ) : station !== undefined ? (
                        <span className="gauge" title="queen's height in its tower">
                          <span style={{ width: `${(100 * Math.abs(registerValue(machineRun!, board, name))) / Math.max(peaks.current.values[i], 1)}%` }} />
                        </span>
                      ) : (
                        <span className="gauge" title="knight lane">
                          <span style={{ width: `${(100 * Math.abs(values[i])) / peaks.current.values[i]}%` }} />
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {machineRun instanceof ProgramRun && <Rulebook board={board} towers={machineRun.stations.length} />}
          {machineRun && storedReason && <p className="muted small">The steps aren't shown on the board because {storedReason}.</p>}
          <MoveLog start={logStart} end={ply} text={notes.current.cache} onPick={(i) => seek(i + 1)} />
          {showRaw && (
            <ol className="raw" ref={rawRef}>
              <li className="plot">{" ".repeat(7)}PLOT {program.plot.join(" ")}</li>
              {rawLines.map((text, i) => (
                <li key={i} value={i === 0 ? 0 : undefined} className={i === pc ? "running" : ""}>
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
