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
        <p className="lead">Write a program, and watch a chess king compute it on an infinite board using only legal moves.</p>
        <Viewer program={queens.program} machine={queens.machine} view="machine" visual="queens" compact assemble autoplay loop initialSpeed={4096} />
        <p className="muted small">
          The Black king is the computer, and every move he makes is his only legal move. Here, queens are solving the six queens puzzle. Each file a to f has a tower with one White queen in it, and her height is the rank being tried. The small
          board shows those ranks as queens, with attacked squares in red. It ends on a2, b4, c6, d1, e3 and f5, where no two queens attack
          each other.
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
            <li>In the Machine view, each variable is a White queen in a tower of pawns, and the board itself answers every "is it zero?" check.</li>
            <li>In the Graph view, the Black king's square holds two variables, so his path draws a picture.</li>
            <li>When the program finishes, Black is checkmated.</li>
          </ol>
          <Viewer program={dragon} compact autoplay loop autoFit initialSpeed={16384} />
        </div>
        <p className="muted small">
          Above: the dragon curve, the shape you get by folding a strip of paper in half twelve times and unfolding it. The king draws it in about
          377,000 legal moves. A smaller one is in the <a href="#/playground?example=dragon-curve">Playground</a>, where you can also watch it in the
          Machine view.
        </p>
      </section>
    </>
  );
}
