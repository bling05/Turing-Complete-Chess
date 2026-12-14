import { useEffect, useRef } from "react";

const COLORS = ["#3692e7", "#629924", "#f0d9b5", "#e03c3c", "#f5c242", "#e8e6e3"];
const DURATION_MS = 2600;

// Bursts once each time `burst` changes to a new number.
export default function Confetti({ burst }: { burst: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!burst) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = width;
    canvas.height = height;
    const pieces = Array.from({ length: 140 }, () => ({
      x: width / 2 + (Math.random() - 0.5) * width * 0.3,
      y: height * 0.35,
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 9 - 3,
      size: 4 + Math.random() * 5,
      spin: Math.random() * Math.PI,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }));
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = now - start;
      ctx.clearRect(0, 0, width, height);
      if (t > DURATION_MS) return;
      ctx.globalAlpha = Math.min(1, (DURATION_MS - t) / 600);
      for (const p of pieces) {
        p.vy += 0.25;
        p.x += p.vx;
        p.y += p.vy;
        p.spin += 0.15;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * Math.abs(Math.cos(p.spin)));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      ctx.clearRect(0, 0, width, height);
    };
  }, [burst]);

  return <canvas ref={canvasRef} className="confetti" />;
}
