import { useMemo } from "react";
import { examples } from "../examples";
import { dragonSource } from "../examples/dragon";
import { compile } from "../lang/compile";
import { machineProgram } from "../sim/machineRun";
import Viewer from "../ui/Viewer";

const source = (id: string) => examples.find((e) => e.id === id)!.source;

export default function Home() {
  const dragon = useMemo(() => compile(dragonSource(12)), []);
  const queens = useMemo(() => ({ program: compile(source("six-queens")), machine: machineProgram(source("six-queens")).program! }), []);

  return (
    <>
      <section className="hero">
        <h1>Turing Complete Chess</h1>
        <p className="lead">Write a program, and watch a chess king run it on an infinite board.</p>
        <Viewer program={queens.program} machine={queens.machine} view="machine" visual="queens" compact assemble autoplay loop initialSpeed={4096} />
        <p className="muted small">
          Solving the six queens puzzle. Each tower is a file, and the queen's height is the rank being tried.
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
            <li>It turns into chess moves. White follows the program, and Black always has exactly one legal move.</li>
            <li>In the Machine view, each variable is a White queen in a tower of pawns.</li>
            <li>In the Graph view, the Black king's path draws a picture.</li>
            <li>Checkmate means the program finished.</li>
          </ol>
          <Viewer program={dragon} compact autoplay loop autoFit initialSpeed={16384} />
        </div>
        <p className="muted small">
          The dragon curve, drawn in about 377,000 moves. Try a smaller one in the{" "}
          <a href="#/playground?example=dragon-curve">Playground</a>.
        </p>
      </section>
    </>
  );
}
