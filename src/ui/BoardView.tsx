import { useEffect, useRef } from "react";
import type { Board, Square } from "../chess/board";
import { pieceImage, piecesReady } from "./pieces";

export type Highlight = Square & { color: string; shape: "fill" | "dot" | "ring" };
export type Trail = { xs: number[]; ys: number[]; count: number };
export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };
export type Guide = { from: Square; to: Square; color: string };

type Props = {
  board: Board;
  version: number;
  highlights?: Highlight[];
  trail?: Trail;
  guides?: Guide[];
  follow?: Square;
  fit?: Bounds & { key: number };
  flashUntil?: number;
  center?: Square;
  scale?: number;
  onSquareClick?: (square: Square) => void;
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

export default function BoardView(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const camera = useRef({ x: props.center?.x ?? 0.5, y: props.center?.y ?? 0.5, scale: props.scale ?? 48 });
  const redraw = useRef(() => {});
  const fitKey = useRef<number>(undefined);
  const lastTouched = useRef(-Infinity);

  useEffect(() => {
    propsRef.current = props;
    const canvas = canvasRef.current;
    if (props.fit && props.fit.key !== fitKey.current && canvas) {
      fitKey.current = props.fit.key;
      const { width, height } = canvas.getBoundingClientRect();
      const { minX, maxX, minY, maxY } = props.fit;
      camera.current.x = (minX + maxX + 1) / 2;
      camera.current.y = (minY + maxY + 1) / 2;
      const scale = Math.min((width - 64) / (maxX - minX + 1), (height - 96) / (maxY - minY + 1));
      camera.current.scale = Math.min(Math.max(scale, MIN_SCALE), 48);
      lastTouched.current = performance.now();
    }
    redraw.current();
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let frame = 0;

    function draw() {
      frame = 0;
      const { board, highlights = [], trail, guides = [], follow, flashUntil = 0 } = propsRef.current;
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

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
            ctx.fillRect(screenX(x), screenY(y), s + 0.5, s + 0.5);
          }
        }
        ctx.globalAlpha = 1;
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
          let lastX = screenX(trail.xs[start] + 0.5);
          let lastY = screenY(trail.ys[start] - 0.5);
          ctx.moveTo(lastX, lastY);
          for (let i = start + 1; i <= end; i++) {
            const px = screenX(trail.xs[i] + 0.5);
            const py = screenY(trail.ys[i] - 0.5);
            if (i < end && Math.abs(px - lastX) < 0.75 && Math.abs(py - lastY) < 0.75) continue;
            ctx.lineTo(px, py);
            lastX = px;
            lastY = py;
          }
          ctx.stroke();
        }
      }

      if ((maxX - minX + 1) * (maxY - minY + 1) <= MAX_DRAWN_SQUARES) {
        for (let x = minX; x <= maxX; x++) {
          for (let y = minY; y <= maxY; y++) {
            const piece = board.get(x, y);
            if (piece) drawPiece(x, y, piece.color, pieceImage(piece));
          }
        }
      } else {
        for (const { x, y, piece } of board.pieces()) {
          if (x >= minX && x <= maxX && y >= minY && y <= maxY) drawPiece(x, y, piece.color, undefined);
        }
      }

      function drawPiece(x: number, y: number, color: string, image: HTMLImageElement | undefined) {
        if (image && s >= 12) {
          ctx.drawImage(image, screenX(x), screenY(y), s, s);
        } else {
          ctx.fillStyle = color === "w" ? "#e8e6e3" : "#e03c3c";
          const size = Math.max(s * 0.6, 2);
          ctx.fillRect(screenX(x) + (s - size) / 2, screenY(y) + (s - size) / 2, size, size);
        }
      }

      const king = board.kings.b;
      if (king && s < 12) {
        ctx.fillStyle = "#e03c3c";
        ctx.beginPath();
        ctx.arc(screenX(king.x + 0.5), screenY(king.y - 0.5), 5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (king && performance.now() < flashUntil) {
        if (Math.floor(performance.now() / 200) % 2 === 0) {
          const size = Math.max(s, 12);
          ctx.fillStyle = "rgba(224, 30, 30, 0.75)";
          ctx.fillRect(screenX(king.x + 0.5) - size / 2, screenY(king.y - 0.5) - size / 2, size, size);
          const image = pieceImage({ color: "b", kind: "k" });
          if (image) ctx.drawImage(image, screenX(king.x + 0.5) - size / 2, screenY(king.y - 0.5) - size / 2, size, size);
        }
        request();
      }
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

    const pointers = new Map<number, { x: number; y: number }>();
    let travel = 0;

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) travel = 0;
    };

    const onMove = (e: PointerEvent) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      lastTouched.current = performance.now();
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
        const point = toBoard(e.clientX, e.clientY);
        propsRef.current.onSquareClick?.({ x: Math.floor(point.x), y: Math.floor(point.y) });
      }
      if (pointers.size > 0) travel = CLICK_SLOP;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      lastTouched.current = performance.now();
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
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
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  return <canvas ref={canvasRef} className="board" />;
}
