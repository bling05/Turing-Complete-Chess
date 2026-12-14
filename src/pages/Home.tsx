import { useMemo } from "react";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import { machineProgram } from "../sim/machineRun";
import Viewer from "../ui/Viewer";

const PHI = (1 + Math.sqrt(5)) / 2;
const goldenGuide = [{ from: { x: 0, y: 0 }, to: { x: 20_000, y: Math.round(20_000 * PHI) }, color: "rgba(245, 194, 66, 0.6)" }];

function ratio({ a, b }: Record<string, number>) {
  return a > 0 ? `b ÷ a = ${(b / a).toFixed(5)}   golden ratio = ${PHI.toFixed(5)}` : "";
}

const source = (id: string) => examples.find((e) => e.id === id)!.source;

export default function Home() {
  const golden = useMemo(() => compile(source("golden-ratio")), []);
  const gcd = useMemo(() => ({ program: compile(source("gcd")), machine: machineProgram(source("gcd")).program! }), []);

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
            <li>Each variable is a tower of White queens. The Black king walks between the towers, and the board itself answers every "is it zero?" check.</li>
            <li>When the program finishes, Black is checkmated.</li>
          </ol>
          <Viewer program={gcd.program} machine={gcd.machine} view="machine" compact autoplay loop initialSpeed={256} />
        </div>
        <p className="muted small">
          Above: finding the greatest common divisor of 84 and 30. The outlines show which part of the program is running.
        </p>
      </section>
    </>
  );
}
