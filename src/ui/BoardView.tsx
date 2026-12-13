import { useEffect, useRef } from "react";
import type { Board, Square } from "../chess/board";
import { pieceImage, piecesReady } from "./pieces";

export type Highlight = Square & { color: string; shape: "fill" | "dot" | "ring" };
export type Line = { from: Square; to: Square; color: string };

type Props = {
  board: Board;
  version: number;
  highlights?: Highlight[];
  lines?: Line[];
  center?: Square;
  scale?: number;
  onSquareClick?: (square: Square) => void;
};

const LIGHT = "#f0d9b5";
const DARK = "#b58863";
const BACKGROUND = "#161512";
const MIN_SCALE = 0.02;
const MAX_SCALE = 160;
const MAX_DRAWN_SQUARES = 250_000;
const CLICK_SLOP = 6;

export default function BoardView(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const camera = useRef({ x: props.center?.x ?? 0, y: props.center?.y ?? 0, scale: props.scale ?? 48 });
  const redraw = useRef(() => {});

  useEffect(() => {
    propsRef.current = props;
    redraw.current();
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let frame = 0;

    function draw() {
      frame = 0;
      const { board, highlights = [], lines = [] } = propsRef.current;
      const { width, height } = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

      const { x: cx, y: cy, scale: s } = camera.current;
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

      if ((maxX - minX + 1) * (maxY - minY + 1) <= MAX_DRAWN_SQUARES) {
        for (let x = minX; x <= maxX; x++) {
          for (let y = minY; y <= maxY; y++) {
            const piece = board.get(x, y);
            if (!piece) continue;
            const image = s >= 12 ? pieceImage(piece) : undefined;
            if (image) {
              ctx.drawImage(image, screenX(x), screenY(y), s, s);
            } else {
              ctx.fillStyle = piece.color === "w" ? "#e8e6e3" : "#e03c3c";
              const size = Math.max(s * 0.6, 1.5);
              ctx.fillRect(screenX(x) + (s - size) / 2, screenY(y) + (s - size) / 2, size, size);
            }
          }
        }
      }

      ctx.lineCap = "round";
      for (const line of lines) {
        ctx.strokeStyle = line.color;
        ctx.lineWidth = Math.max(s * 0.12, 2);
        ctx.beginPath();
        ctx.moveTo(screenX(line.from.x) + s / 2, screenY(line.from.y) + s / 2);
        ctx.lineTo(screenX(line.to.x) + s / 2, screenY(line.to.y) + s / 2);
        ctx.stroke();
      }
    }

    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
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
      const points = [...pointers.values()];
      if (pointers.size === 2) {
        const other = points.find((p) => p !== last)!;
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
