import { useMemo } from "react";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import { machineProgram } from "../sim/machineRun";
import Viewer from "../ui/Viewer";

const source = (id: string) => examples.find((e) => e.id === id)!.source;

export default function Home() {
  const dragon = useMemo(() => compile(source("dragon-curve")), []);
  const queens = useMemo(() => ({ program: compile(source("six-queens")), machine: machineProgram(source("six-queens")).program! }), []);

  return (
    <>
      <section className="hero">
        <h1>Turing Complete Chess</h1>
        <p className="lead">Write a program, and watch a chess king compute it on an infinite board using only legal moves.</p>
        <Viewer program={dragon} compact autoplay loop autoFit initialSpeed={65536} />
        <p className="muted small">
          The dragon curve, drawn by a chess king. It's the shape you get by folding a strip of paper in half eight times and unfolding it, and
          every one of its two million moves is legal.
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
          <Viewer program={queens.program} machine={queens.machine} view="machine" compact autoplay loop initialSpeed={4096} />
        </div>
        <p className="muted small">
          Above: queens solving the six queens puzzle. Each file a to f is a tower, and its queen's height is the rank it tries. It ends on
          a2, b4, c6, d1, e3 and f5, where no two queens attack each other.
        </p>
      </section>
    </>
  );
}
