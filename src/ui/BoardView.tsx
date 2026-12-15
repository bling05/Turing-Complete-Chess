import { useEffect, useRef } from "react";
import type { Board, Square } from "../chess/board";
import { bounceAt, moverAt, tileAt, type Build } from "./building";
import { pieceImage, piecesReady } from "./pieces";

export type Highlight = Square & { color: string; shape: "fill" | "dot" | "ring" };
// `unit`: squares per plotted unit. Zoomed out, the trail snaps to units, since
// the king's small steps inside one don't show and cost a lot to draw.
export type Trail = { xs: ArrayLike<number>; ys: ArrayLike<number>; count: number; unit?: number };
export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };
export type Guide = { from: Square; to: Square; color: string };
// Plotted values as a graph: `unit` squares per step, with the king's pocket at value (0, 0) on square (0, 0).
export type Graph = { unit: number; grid: boolean; axes?: string[] };
// How many moves the king spent in each unit cell, keyed "x,y".
export type Heat = { cells: Map<string, number>; max: number };
// A labelled box around squares minX..maxX by minY..maxY.
// A glowing outline is tinted inside; a bold one is drawn solid. A wide
// label shows even when it sticks out past the box.
export type Outline = Bounds & { label?: string; color: string; glow?: boolean; bold?: boolean; wide?: boolean; labelAt?: "top" | "bottom" | "inside" };
// A line of attack, drawn from the centre of one square to another.
export type Ray = { from: Square; to: Square; color: string };

// The piece standing on `to` is drawn on its way there from `from`.
export type Slide = { from: Square; to: Square; start: number; ms: number };

export type Hover = Square & { left: number; top: number };

type Camera = Square & { scale: number };

type Props = {
  board: Board;
  version: number;
  highlights?: Highlight[];
  trail?: Trail;
  guides?: Guide[];
  graph?: Graph;
  heat?: Heat;
  outlines?: Outline[];
  rays?: Ray[];
  label?: string;
  follow?: Square;
  // `glide`: milliseconds the camera takes to get there.
  fit?: Bounds & { key: number; glide?: number };
  build?: Build;
  // The latest move, sliding into place.
  slide?: Slide;
  flashUntil?: number;
  center?: Square;
  scale?: number;
  // Pieces are drawn as dots when squares are smaller than this many pixels.
  dotsBelow?: number;
  zoomSlider?: boolean;
  // Called when the person pans or zooms.
  onCamera?: () => void;
  onSquareClick?: (square: Square) => void;
  // The square under the pointer, or the one tapped, and where that is in pixels.
  onHover?: (spot: Hover | undefined) => void;
};

const LIGHT = "#f0d9b5";
const DARK = "#b58863";
const BACKGROUND = "#161512";
const TRAIL = "54, 146, 231";
const MIN_SCALE = 0.002;
const MAX_SCALE = 160;
const MAX_DRAWN_SQUARES = 250_000;
const CLICK_SLOP = 6;
const FOLLOW_PAUSE_MS = 3000;
const TICK_GAP = 56;
const LAST_MOVE = "rgba(155, 199, 0, 0.41)";
const DUST_MS = 320;

// The zoom slider's position, 0 to 1000, for a scale.
const sliderValue = (scale: number) => (1000 * Math.log(scale / MIN_SCALE)) / Math.log(MAX_SCALE / MIN_SCALE);
const sliderScale = (value: number) => MIN_SCALE * (MAX_SCALE / MIN_SCALE) ** (value / 1000);

// The smallest of 1, 2, 5, 10, 20, 50… units that keeps ticks `gap` pixels apart.
function tickStep(pixelsPerUnit: number, gap: number) {
  let step = 1;
  for (let i = 0; step * pixelsPerUnit < gap; i++) step *= i % 3 === 1 ? 2.5 : 2;
  return step;
}

function gridColor(value: number, squareAlpha: number) {
  const alpha = value === 0 ? 0.55 : 0.28;
  return squareAlpha > 0.5 ? `rgba(0, 0, 0, ${alpha})` : `rgba(255, 255, 255, ${alpha * 0.6})`;
}

export default function BoardView(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const propsRef = useRef(props);
  const camera = useRef({ x: props.center?.x ?? 0.5, y: props.center?.y ?? 0.5, scale: props.scale ?? 48 });
  const redraw = useRef(() => {});
  const fitKey = useRef<number>(undefined);
  const lastTouched = useRef(-Infinity);
  const glide = useRef<{ from: Camera; to: Camera; start: number; ms: number }>(undefined);

  // The person moved the camera.
  const touch = () => {
    lastTouched.current = performance.now();
    glide.current = undefined;
    propsRef.current.onCamera?.();
  };

  useEffect(() => {
    propsRef.current = props;
    const canvas = canvasRef.current;
    if (props.fit && props.fit.key !== fitKey.current && canvas) {
      fitKey.current = props.fit.key;
      const { width, height } = canvas.getBoundingClientRect();
      const { minX, maxX, minY, maxY } = props.fit;
      const scale = Math.min((width - 24) / (maxX - minX + 1), (height - 24) / (maxY - minY + 1));
      const to = { x: (minX + maxX + 1) / 2, y: (minY + maxY + 1) / 2, scale: Math.min(Math.max(scale, MIN_SCALE), 48) };
      const now = performance.now();
      glide.current = props.fit.glide ? { from: { ...camera.current }, to, start: now, ms: props.fit.glide } : undefined;
      if (!glide.current) camera.current = to;
      lastTouched.current = now;
    }
    redraw.current();
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let frame = 0;

    function draw() {
      frame = 0;
      const { board, highlights = [], trail, guides = [], graph, heat, outlines = [], rays = [], label, follow, flashUntil = 0, dotsBelow = 12 } = propsRef.current;
      const now = performance.now();
      const build = propsRef.current.build && now < propsRef.current.build.end ? propsRef.current.build : undefined;
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      if (glide.current) {
        const { from, to, start, ms } = glide.current;
        const t = Math.min(Math.max((now - start) / ms, 0), 1);
        const eased = t * t * (3 - 2 * t);
        camera.current = {
          x: from.x + (to.x - from.x) * eased,
          y: from.y + (to.y - from.y) * eased,
          scale: from.scale * (to.scale / from.scale) ** eased,
        };
        if (t === 1) glide.current = undefined;
        request();
      }

      const cam = camera.current;
      if (follow && performance.now() - lastTouched.current > FOLLOW_PAUSE_MS) {
        const dx = follow.x + 0.5 - cam.x;
        const dy = follow.y + 0.5 - cam.y;
        const margin = Math.min(width, height) / cam.scale / 4;
        if (Math.abs(dx) > margin || Math.abs(dy) > margin) {
          cam.x += dx * 0.15;
          cam.y += dy * 0.15;
          request();
        }
      }

      const { x: cx, y: cy, scale: s } = cam;
      if (sliderRef.current) sliderRef.current.value = String(sliderValue(s));
      const screenX = (x: number) => (x - cx) * s + width / 2;
      const screenY = (y: number) => height / 2 - (y + 1 - cy) * s;
      const minX = Math.floor(cx - width / 2 / s);
      const maxX = Math.ceil(cx + width / 2 / s);
      const minY = Math.floor(cy - height / 2 / s) - 1;
      const maxY = Math.ceil(cy + height / 2 / s);

      ctx.fillStyle = BACKGROUND;
      ctx.fillRect(0, 0, width, height);

      const squareAlpha = Math.min(Math.max((s - 6) / 10, 0), 1);
      if (squareAlpha > 0) {
        ctx.globalAlpha = squareAlpha;
        for (let x = minX; x <= maxX; x++) {
          for (let y = minY; y <= maxY; y++) {
            ctx.fillStyle = (x + y) & 1 ? LIGHT : DARK;
            const size = build ? tileAt(build, Math.hypot(x - cam.x, y - cam.y), now) : 1;
            const inset = ((1 - size) * s) / 2;
            if (size > 0) ctx.fillRect(screenX(x) + inset, screenY(y) + inset, s * size + 0.5, s * size + 0.5);
          }
        }
        ctx.globalAlpha = 1;
      }

      if (heat && graph) {
        const u = graph.unit;
        const size = Math.max(u * s, 1);
        const top = Math.log(heat.max + 1);
        for (const [key, count] of heat.cells) {
          const [x, y] = key.split(",").map(Number);
          const sx = screenX(x * u);
          const sy = screenY(y * u + u - 1.5);
          if (sx + size < 0 || sx > width || sy + size < 0 || sy > height) continue;
          ctx.fillStyle = `rgba(245, 150, 40, ${0.15 + (0.6 * Math.log(count + 1)) / top})`;
          ctx.fillRect(sx, sy, size, size);
        }
      }

      const box = (o: Bounds) => ({ left: screenX(o.minX), right: screenX(o.maxX + 1), top: screenY(o.maxY), bottom: screenY(o.minY - 1) });
      // Outlines fade in once the pieces they describe are nearly there.
      const outlineAlpha = build ? Math.max((now - build.start) / (build.end - build.start), 0) ** 4 : 1;
      ctx.globalAlpha = outlineAlpha;
      for (const o of outlines) {
        if (!o.glow) continue;
        const { left, right, top, bottom } = box(o);
        ctx.fillStyle = o.color.replace(/[\d.]+\)$/, "0.16)");
        ctx.fillRect(left, top, right - left, bottom - top);
      }
      ctx.globalAlpha = 1;

      const pixelsPerUnit = graph ? graph.unit * s : 0;
      const step = graph ? tickStep(pixelsPerUnit, graph.axes ? TICK_GAP : 12) : 1;
      // Board coordinate of the line through value v.
      const lineX = (v: number) => screenX(v * graph!.unit + graph!.unit / 2);
      const lineY = (v: number) => screenY(v * graph!.unit - 0.5);
      const firstX = graph ? Math.floor(minX / graph.unit / step) * step : 0;
      const firstY = graph ? Math.floor(minY / graph.unit / step) * step : 0;

      if (graph?.grid) {
        ctx.lineWidth = 1;
        for (let v = firstX; v * graph.unit <= maxX + graph.unit; v += step) {
          ctx.strokeStyle = gridColor(v, squareAlpha);
          ctx.beginPath();
          ctx.moveTo(Math.round(lineX(v)) + 0.5, 0);
          ctx.lineTo(Math.round(lineX(v)) + 0.5, height);
          ctx.stroke();
        }
        for (let v = firstY; v * graph.unit <= maxY + graph.unit; v += step) {
          ctx.strokeStyle = gridColor(v, squareAlpha);
          ctx.beginPath();
          ctx.moveTo(0, Math.round(lineY(v)) + 0.5);
          ctx.lineTo(width, Math.round(lineY(v)) + 0.5);
          ctx.stroke();
        }
      }

      for (const h of highlights) {
        const sx = screenX(h.x);
        const sy = screenY(h.y);
        ctx.fillStyle = h.color;
        ctx.strokeStyle = h.color;
        if (h.shape === "fill" || s < 8) {
          ctx.fillRect(sx, sy, Math.max(s, 2), Math.max(s, 2));
        } else if (h.shape === "dot") {
          ctx.beginPath();
          ctx.arc(sx + s / 2, sy + s / 2, s * 0.17, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.lineWidth = Math.max(s * 0.08, 1.5);
          ctx.strokeRect(sx + ctx.lineWidth / 2, sy + ctx.lineWidth / 2, s - ctx.lineWidth, s - ctx.lineWidth);
        }
      }

      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      for (const guide of guides) {
        ctx.strokeStyle = guide.color;
        ctx.beginPath();
        ctx.moveTo(screenX(guide.from.x + 0.5), screenY(guide.from.y - 0.5));
        ctx.lineTo(screenX(guide.to.x + 0.5), screenY(guide.to.y - 0.5));
        ctx.stroke();
      }
      ctx.setLineDash([]);

      if (trail && trail.count > 1) {
        const buckets = 6;
        const size = Math.ceil(trail.count / buckets);
        ctx.lineWidth = Math.min(Math.max(s * 0.12, 1.5), 4);
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        for (let b = 0; b < buckets; b++) {
          const start = b * size;
          const end = Math.min(trail.count - 1, (b + 1) * size);
          if (start >= end) continue;
          ctx.strokeStyle = `rgba(${TRAIL}, ${0.2 + (0.7 * (b + 1)) / buckets})`;
          ctx.beginPath();
          const unit = trail.unit && s * trail.unit < 24 ? trail.unit : 0;
          const snap = (v: number) => (unit ? Math.floor(v / unit) * unit + unit / 2 - 0.5 : v);
          // Long runs pass the same spots many times. Each segment on screen is
          // drawn once, and segments off screen are skipped.
          const off = (x: number, y: number) => x < -20 || x > width + 20 || y < -20 || y > height + 20;
          const seen = new Set<number>();
          let lastX = screenX(snap(trail.xs[start]) + 0.5);
          let lastY = screenY(snap(trail.ys[start]) - 0.5);
          let lifted = false;
          ctx.moveTo(lastX, lastY);
          for (let i = start + 1; i <= end; i++) {
            const px = screenX(snap(trail.xs[i]) + 0.5);
            const py = screenY(snap(trail.ys[i]) - 0.5);
            if (i < end && Math.abs(px - lastX) < 0.75 && Math.abs(py - lastY) < 0.75) continue;
            let skip = off(px, py) && off(lastX, lastY);
            if (!skip && !off(px, py) && !off(lastX, lastY)) {
              const a = (Math.round(lastX) + 32) * 8192 + Math.round(lastY) + 32;
              const b = (Math.round(px) + 32) * 8192 + Math.round(py) + 32;
              const key = a < b ? a * 67108864 + b : b * 67108864 + a;
              skip = seen.has(key);
              seen.add(key);
            }
            if (skip) {
              lifted = true;
            } else {
              if (lifted) ctx.moveTo(lastX, lastY);
              lifted = false;
              ctx.lineTo(px, py);
            }
            lastX = px;
            lastY = py;
          }
          ctx.stroke();
        }
      }

      if (build) {
        ctx.fillStyle = LAST_MOVE;
        for (const mover of build.movers) {
          if (mover.piece.kind === "p") continue;
          const { from, to, moving } = moverAt(mover, build.start, now);
          if (moving) for (const { x, y } of [from, to]) ctx.fillRect(screenX(x), screenY(y), s, s);
        }
      }

      const slide = propsRef.current.slide;
      const sliding = slide && now < slide.start + slide.ms ? slide : undefined;
      const hidden = (x: number, y: number) => build?.settled.has(`${x},${y}`) || (sliding?.to.x === x && sliding.to.y === y);

      if ((maxX - minX + 1) * (maxY - minY + 1) <= MAX_DRAWN_SQUARES) {
        for (let x = minX; x <= maxX; x++) {
          for (let y = minY; y <= maxY; y++) {
            const piece = board.get(x, y);
            if (piece && !hidden(x, y)) drawPiece(x, y, piece.color, pieceImage(piece, s));
          }
        }
      } else {
        for (const { x, y, piece } of board.piecesIn(minX, maxX, minY, maxY)) {
          if (!hidden(x, y)) drawPiece(x, y, piece.color, undefined);
        }
      }

      if (sliding) {
        const piece = board.get(sliding.to.x, sliding.to.y);
        const t = Math.max((now - sliding.start) / sliding.ms, 0);
        const eased = t * t * (3 - 2 * t);
        const hop = piece?.kind === "n" ? 4 * t * (1 - t) * 0.5 : 0;
        const x = sliding.from.x + (sliding.to.x - sliding.from.x) * eased;
        const y = sliding.from.y + (sliding.to.y - sliding.from.y) * eased + hop;
        if (piece) drawPiece(x, y, piece.color, pieceImage(piece, s));
        request();
      }

      if (build) {
        for (const mover of build.movers) {
          const { x, y, lift, flat, alpha } = moverAt(mover, build.start, now);
          if (alpha <= 0 || x < minX - 1 || x > maxX + 1 || y < minY - 1 || y > maxY + 1) continue;
          ctx.globalAlpha = alpha;
          const image = pieceImage(mover.piece, s);
          if (!image || s < dotsBelow) {
            drawPiece(x, y, mover.piece.color, image);
            continue;
          }
          const up = lift + bounceAt(build, { x, y }, now);
          const left = screenX(x) + s / 2;
          const bottom = screenY(y) + s;
          if (up > 0) {
            ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
            ctx.beginPath();
            ctx.ellipse(left, bottom - s * 0.14, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          const wide = s * (1 + flat * 0.7 + lift * 0.15);
          const tall = s * (1 - flat + lift * 0.15);
          ctx.drawImage(image, left - wide / 2, bottom - tall - up * s, wide, tall);
        }
        ctx.globalAlpha = 1;
        for (const { x, y, time } of build.thuds) {
          const t = (now - build.start - time) / DUST_MS;
          if (t <= 0 || t >= 1 || s < 12) continue;
          ctx.fillStyle = `rgba(255, 250, 240, ${0.7 * (1 - t)})`;
          for (let i = 0; i < 10; i++) {
            const angle = (i / 10) * Math.PI * 2;
            const reach = s * (0.5 + 1.1 * Math.sqrt(t));
            ctx.beginPath();
            ctx.arc(screenX(x + 0.5) + Math.cos(angle) * reach, screenY(y - 0.5) + Math.sin(angle) * reach * 0.7, s * 0.14 * (1 - t * 0.6), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        request();
      }

      ctx.lineCap = "round";
      for (const ray of rays) {
        ctx.strokeStyle = ray.color;
        ctx.lineWidth = Math.min(Math.max(s * 0.14, 2), 6);
        ctx.beginPath();
        ctx.moveTo(screenX(ray.from.x + 0.5), screenY(ray.from.y - 0.5));
        ctx.lineTo(screenX(ray.to.x + 0.5), screenY(ray.to.y - 0.5));
        ctx.stroke();
        ctx.fillStyle = ray.color;
        ctx.beginPath();
        ctx.arc(screenX(ray.to.x + 0.5), screenY(ray.to.y - 0.5), Math.min(Math.max(s * 0.22, 4), 10), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = "12px ui-monospace, Consolas, monospace";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = outlineAlpha;
      for (const o of outlines) {
        const { left, right, top, bottom } = box(o);
        if (right < 0 || left > width || bottom < 0 || top > height) continue;
        ctx.strokeStyle = o.color;
        ctx.lineWidth = o.glow || o.bold ? 2.5 : 1.5;
        ctx.setLineDash(o.glow || o.bold ? [] : [5, 4]);
        ctx.strokeRect(left, top, right - left, bottom - top);
        ctx.setLineDash([]);
        const w = o.label ? ctx.measureText(o.label).width + 10 : 0;
        if (!o.label || (!o.wide && right - left < w * 0.6)) continue;
        const lx = Math.min(Math.max((left + right) / 2, w / 2 + 4, left + w / 2), width - w / 2 - 4, right - w / 2);
        const inside = Math.min(Math.max(top + 14, 14), bottom - 14, height - 14);
        const ly = o.labelAt === "top" ? top - 11 : o.labelAt === "inside" ? inside : bottom + 11;
        ctx.fillStyle = o.glow || o.bold ? o.color : "rgba(22, 21, 18, 0.85)";
        ctx.beginPath();
        ctx.roundRect(lx - w / 2, ly - 9, w, 18, 4);
        ctx.fill();
        ctx.fillStyle = o.glow || o.bold ? "#161512" : "#e8e6e3";
        ctx.textAlign = "center";
        ctx.fillText(o.label, lx, ly + 0.5);
      }
      ctx.globalAlpha = 1;

      function tag(text: string, x: number, y: number) {
        const w = Math.max(ctx.measureText(text).width + 8, 22);
        ctx.fillStyle = "#f5c242";
        ctx.fillRect(x - w / 2, y - 8, w, 16);
        ctx.fillStyle = "#161512";
        ctx.textAlign = "center";
        ctx.fillText(text, x, y + 0.5);
      }

      function drawPiece(x: number, y: number, color: string, image: HTMLImageElement | undefined) {
        if (image && s >= dotsBelow) {
          ctx.drawImage(image, screenX(x), screenY(y), s, s);
        } else {
          ctx.fillStyle = color === "w" ? "#e8e6e3" : "#e03c3c";
          const size = Math.max(s * 0.6, 2);
          ctx.fillRect(screenX(x) + (s - size) / 2, screenY(y) + (s - size) / 2, size, size);
        }
      }

      const king = board.kings.b;
      if (king && s < dotsBelow && !hidden(king.x, king.y)) {
        ctx.fillStyle = "#e03c3c";
        ctx.beginPath();
        ctx.arc(screenX(king.x + 0.5), screenY(king.y - 0.5), 5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (graph?.axes) {
        const [xName = "", yName = ""] = graph.axes;
        const tagX = king ? Math.min(Math.max(screenX(king.x + 0.5), 60), width - 60) : -Infinity;
        const tagY = king ? Math.min(Math.max(screenY(king.y - 0.5), 30), height - 30) : -Infinity;
        ctx.font = "11px ui-monospace, Consolas, monospace";
        ctx.fillStyle = "rgba(22, 21, 18, 0.8)";
        ctx.fillRect(0, height - 20, width, 20);
        ctx.fillRect(0, 0, 40, height - 20);
        ctx.fillStyle = "#bababa";
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        for (let v = firstX; v * graph.unit <= maxX + graph.unit; v += step) {
          const x = lineX(v);
          if (x > 44 && x < width - 60 && Math.abs(x - tagX) > 28) ctx.fillText(v.toLocaleString("en-US"), x, height - 10);
        }
        ctx.textAlign = "right";
        for (let v = firstY; v * graph.unit <= maxY + graph.unit; v += step) {
          const y = lineY(v);
          if (y > 24 && y < height - 28 && Math.abs(y - tagY) > 14) ctx.fillText(v.toLocaleString("en-US"), 36, y);
        }
        if (king) {
          const vx = Math.floor(king.x / graph.unit);
          const vy = Math.floor(king.y / graph.unit);
          const kx = screenX(king.x + 0.5);
          const ky = screenY(king.y - 0.5);
          ctx.strokeStyle = "rgba(245, 194, 66, 0.6)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(kx, ky);
          ctx.lineTo(kx, height - 20);
          ctx.moveTo(kx, ky);
          ctx.lineTo(40, ky);
          ctx.stroke();
          ctx.setLineDash([]);
          tag(vx.toLocaleString("en-US"), tagX, height - 10);
          tag(vy.toLocaleString("en-US"), 20, tagY);
        }
        ctx.fillStyle = "#e8e6e3";
        ctx.textAlign = "right";
        ctx.fillText(xName + " →", width - 8, height - 10);
        ctx.textAlign = "left";
        ctx.fillText("↑ " + yName, 6, 12);
      }

      if (king && label) {
        ctx.font = "12px ui-monospace, Consolas, monospace";
        const textWidth = ctx.measureText(label).width;
        const lx = screenX(king.x + 0.5) - textWidth / 2 - 6;
        const ly = screenY(king.y) - Math.max(s * 0.25, 6) - 22;
        ctx.fillStyle = "rgba(22, 21, 18, 0.85)";
        ctx.beginPath();
        ctx.roundRect(lx, ly, textWidth + 12, 20, 4);
        ctx.fill();
        ctx.fillStyle = "#e8e6e3";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(label, lx + 6, ly + 10.5);
      }

      if (king && performance.now() < flashUntil) {
        if (Math.floor(performance.now() / 200) % 2 === 0) {
          const size = Math.max(s, 12);
          ctx.fillStyle = "rgba(224, 30, 30, 0.75)";
          ctx.fillRect(screenX(king.x + 0.5) - size / 2, screenY(king.y - 0.5) - size / 2, size, size);
          const image = pieceImage({ color: "b", kind: "k" }, size);
          if (image) ctx.drawImage(image, screenX(king.x + 0.5) - size / 2, screenY(king.y - 0.5) - size / 2, size, size);
        }
        request();
      }
      // The board can move under a pointer that's holding still.
      updateHover();
    }

    function request() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    redraw.current = request;

    const toBoard = (px: number, py: number) => {
      const rect = canvas.getBoundingClientRect();
      const { x, y, scale } = camera.current;
      return { x: x + (px - rect.left - rect.width / 2) / scale, y: y - (py - rect.top - rect.height / 2) / scale };
    };

    const zoomAt = (px: number, py: number, factor: number) => {
      const before = toBoard(px, py);
      camera.current.scale = Math.min(Math.max(camera.current.scale * factor, MIN_SCALE), MAX_SCALE);
      const after = toBoard(px, py);
      camera.current.x += before.x - after.x;
      camera.current.y += before.y - after.y;
      request();
    };

    let mouse: { x: number; y: number } | undefined;
    let hovered: string | undefined;
    const updateHover = () => {
      const { onHover } = propsRef.current;
      if (!onHover) return;
      const point = mouse && toBoard(mouse.x, mouse.y);
      const square = point && { x: Math.floor(point.x), y: Math.floor(point.y) };
      const key = square && `${square.x},${square.y}`;
      if (key === hovered) return;
      hovered = key;
      const rect = canvas.getBoundingClientRect();
      onHover(square && { ...square, left: mouse!.x - rect.left, top: mouse!.y - rect.top });
    };
    const onLeave = () => {
      mouse = undefined;
      updateHover();
    };

    const pointers = new Map<number, { x: number; y: number }>();
    let travel = 0;

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) travel = 0;
    };

    const onMove = (e: PointerEvent) => {
      const last = pointers.get(e.pointerId);
      if (!last) {
        mouse = { x: e.clientX, y: e.clientY };
        updateHover();
        return;
      }
      mouse = undefined;
      touch();
      if (pointers.size === 2) {
        const other = [...pointers.values()].find((p) => p !== last)!;
        const before = Math.hypot(last.x - other.x, last.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before > 0) zoomAt((e.clientX + other.x) / 2, (e.clientY + other.y) / 2, after / before);
      }
      const dx = (e.clientX - last.x) / pointers.size;
      const dy = (e.clientY - last.y) / pointers.size;
      travel += Math.hypot(dx, dy);
      camera.current.x -= dx / camera.current.scale;
      camera.current.y += dy / camera.current.scale;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      request();
    };

    const onUp = (e: PointerEvent) => {
      const wasOnly = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (wasOnly && travel < CLICK_SLOP) {
        mouse = { x: e.clientX, y: e.clientY };
        updateHover();
        const point = toBoard(e.clientX, e.clientY);
        propsRef.current.onSquareClick?.({ x: Math.floor(point.x), y: Math.floor(point.y) });
      }
      if (pointers.size > 0) travel = CLICK_SLOP;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      touch();
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("mouseleave", onLeave);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    const observer = new ResizeObserver(request);
    observer.observe(canvas);
    piecesReady.then(request);
    request();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("mouseleave", onLeave);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  const onSlide = (value: number) => {
    touch();
    camera.current.scale = sliderScale(value);
    redraw.current();
  };

  return (
    <>
      <canvas ref={canvasRef} className="board" />
      {props.zoomSlider !== false && (
        <input
          ref={sliderRef}
          className="zoom"
          type="range"
          min={0}
          max={1000}
          defaultValue={sliderValue(camera.current.scale)}
          onChange={(e) => onSlide(Number(e.target.value))}
          aria-label="Zoom"
        />
      )}
    </>
  );
}
