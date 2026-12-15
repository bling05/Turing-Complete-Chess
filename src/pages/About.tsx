import { examples } from "../examples";
import { compile } from "../lang/compile";
import { machineProgram } from "../sim/machineRun";
import { tracking } from "../track";
import Viewer from "../ui/Viewer";

const { source } = examples.find((e) => e.id === "addition")!;
const addition = { program: compile(source), machine: machineProgram(source).program! };

export default function About() {
  return (
    <section className="prose">
      <h1>About</h1>

      <p>
        Turing Complete Chess turns a small program into a chess position on an infinite board. White's moves are scripted by the
        program, and Black never has more than one legal move. Checkmate means the program finished.
      </p>
      <p>This isn't best play. White could checkmate in one move from the start of every example, but follows the program instead.</p>

      <h2>Graph view</h2>
      <p>
        The Black king's column and row store two numbers, and White knights on their own lanes store the rest. Six White rooks box the
        king in and steer him from square to square, so his path draws a picture.
      </p>

      <h2>Machine view</h2>
      <p>
        Each variable is a White queen in a tube of pawns, and her height is its value. The Black king walks along a corridor below,
        boxed in by two rooks.
      </p>
      <Viewer program={addition.program} machine={addition.machine} view="machine" compact autoplay loop initialSpeed={16} />
      <p className="muted small">Adding 5 and 3: one queen goes down as the other goes up.</p>
      <p>
        To check for zero, two knights step aside and the queen attacks the king's row. If she's at the bottom, he has to step left.
        If she's any higher, he has to step right. That picks which way the program goes.
      </p>
      <p>
        Small programs also have their steps laid out in pieces to the right of the towers. A queen stands under the current step, and
        White does what the pieces above her say.
      </p>

      <h2>Language</h2>
      <p>
        Programs use a small part of Python: whole numbers, arrays, loops, <code>if</code> and arithmetic. The language guide in
        the <a href="#/playground">Playground</a> lists everything.
      </p>

      <h2>Earlier work</h2>
      <ul>
        <li>Marvin Minsky, the Minsky register machine (1961), the model this site runs</li>
        <li>
          Adam P. Goucher, <a href="https://cp4space.hatsya.com/2013/04/05/3d-chess-is-turing-complete/">3D chess is Turing-complete</a> (2013)
        </li>
        <li>
          C. D. A. Evans and Joel David Hamkins, <a href="https://arxiv.org/abs/1302.4377">Transfinite game values in infinite chess</a> (2013)
        </li>
        <li>
          Matthew Bolan and Andreas Tsevas, <a href="https://arxiv.org/abs/2602.14277">Universality of Infinite Chess</a> (2026)
        </li>
      </ul>

      <h2>Credits</h2>
      <p>
        Chess pieces by Cburnett, used under the BSD license. Wood sounds by <a href="https://kenney.nl">Kenney</a>. Board colors follow lichess. Made by{" "}
        <a href="https://github.com/bling05">Branton Ling</a>; source on{" "}
        <a href="https://github.com/bling05/Turing-Complete-Chess">GitHub</a>.
      </p>
      {tracking && <p>The site counts visits and which features get used, without cookies and without collecting anyone's code.</p>}
    </section>
  );
}
