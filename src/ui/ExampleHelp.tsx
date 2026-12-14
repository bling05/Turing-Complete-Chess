import { useRef, useState, type PointerEvent } from "react";
import type { Example } from "../examples";

type Props = { example: Example; onClose: () => void };

// A panel that floats over the page and stays put while you keep working.
// Drag it by its title bar.
export default function ExampleHelp({ example, onClose }: Props) {
  const [at, setAt] = useState(() => ({ x: 16, y: Math.max(80, window.innerHeight - 380) }));
  const drag = useRef<{ dx: number; dy: number }>(undefined);

  function down(e: PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { dx: e.clientX - at.x, dy: e.clientY - at.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const x = Math.min(Math.max(e.clientX - drag.current.dx, 0), window.innerWidth - 120);
    const y = Math.min(Math.max(e.clientY - drag.current.dy, 0), window.innerHeight - 40);
    setAt({ x, y });
  }

  return (
    <aside className="help" style={{ left: at.x, top: at.y }} aria-label={`How ${example.title} works`}>
      <div className="help-title" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = undefined)}>
        <strong>How it works: {example.title}</strong>
        <button onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="help-body">
        {example.explain.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
    </aside>
  );
}
