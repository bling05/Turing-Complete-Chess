import { useMemo } from "react";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import Viewer from "../ui/Viewer";

const PHI = (1 + Math.sqrt(5)) / 2;
const goldenGuide = [{ from: { x: 0, y: 0 }, to: { x: 20_000, y: Math.round(20_000 * PHI) }, color: "rgba(245, 194, 66, 0.6)" }];

function ratio({ a, b }: Record<string, number>) {
  return a > 0 ? `b ÷ a = ${(b / a).toFixed(5)}   golden ratio = ${PHI.toFixed(5)}` : "";
}

const source = (id: string) => examples.find((e) => e.id === id)!.source;

export default function Home() {
  const golden = useMemo(() => compile(source("golden-ratio")), []);
  const addition = useMemo(() => compile(source("addition")), []);

  return (
    <>
      <section className="hero">
        <h1>Turing Complete Chess</h1>
        <p className="lead">Write a program, and watch a chess king compute it on an infinite board using only legal moves.</p>
        <Viewer program={golden} compact autoplay loop autoFit initialSpeed={4096} guides={goldenGuide} readout={ratio} />
        <p className="muted small">
          Fibonacci numbers, worked out by chess. Every corner of the king's path is a pair of neighbors in the sequence, and the corners line up
          along the golden ratio (the dashed line).
        </p>
        <div className="row">
          <a className="button" href="#/examples">
            Examples
          </a>
          <a className="button" href="#/playground">
            Playground
          </a>
        </div>
      </section>

      <section className="how">
        <h2>How it works</h2>
        <div className="how-grid">
          <ol>
            <li>You write a small program in Python-style code.</li>
            <li>It turns into chess moves: White follows the program, and Black always has exactly one legal move.</li>
            <li>The Black king's square holds two of your variables, so its path draws your program.</li>
            <li>When the program finishes, Black is checkmated.</li>
          </ol>
          <Viewer program={addition} compact autoplay loop initialSpeed={16} scale={22} />
        </div>
        <p>
          Some examples also have a Machine view, where each variable is a queen in a tower and the board itself answers every "is it zero?"
          check.
        </p>
        <p className="muted small">
          Above: adding 5 and 3. The king first walks out to (5, 3) as the variables are set, then walks a staircase as each unit moves from a to b, ending at (0, 8). Six White rooks keep
          it boxed in, so every step is forced.
        </p>
      </section>
    </>
  );
}
