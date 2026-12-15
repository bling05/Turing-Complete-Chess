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

      <h2>What it is</h2>
      <p>
        Turing Complete Chess turns a small program into a chess position on an infinite board. Playing out the
        position runs the program, and checkmate means the program finished.
      </p>

      <h2>Graph view</h2>
      <p>
        The Black king's square stores two numbers: how far right he is, and how far up. Other numbers are stored as
        White knights on their own lanes.
      </p>
      <p>
        Six White rooks keep the king boxed into a two-square pocket. White moves the rooks so that Black always has
        exactly one legal move, which takes the king to his next square.
      </p>
      <p>
        Moving the pocket one step changes a number by one. Checking whether a number is zero or negative is just looking at where
        the king is. That is enough to run any counter-machine program, which is a known Turing complete model.
      </p>

      <h2>Machine view</h2>
      <p>
        Here each variable is a White queen in a tube of pawns, and her height is its value. Adding or taking away 1 moves her one
        square. The Black king walks along a corridor below the towers, boxed in by two rooks called the carriage.
      </p>
      <Viewer program={addition.program} machine={addition.machine} view="machine" compact autoplay loop initialSpeed={16} />
      <p className="muted small">Adding 5 and 3: the queen in tower a goes down as the queen in tower b goes up. The program's steps are left out here.</p>
      <p>
        To check for zero, two knights step aside and the queen attacks the king's row. If she's at the bottom, he has to step left.
        If she's any higher, he has to step right. White plays the same three moves either way, so the position decides which way the
        program goes. Multiplying, dividing and comparing are all loops of these steps.
      </p>
      <p>
        If the program is small enough, its steps are laid out in pieces to the right of the towers. A queen called the program counter
        stands under the current step, and White does what the pieces above her say. After the last step she drops to the king's row and
        checkmates him. For <code>stalemate()</code>, the carriage closes instead so he can't move.
      </p>
      <p>
        Variables that go below zero get a second tower that counts down. Programs that are too big or use negative numbers show only
        the towers, with a spare queen waiting on the right to give checkmate.
      </p>

      <h2>What is scripted and what is forced</h2>
      <p>
        White's moves are scripted by the program, and every Black move is forced. In the Machine view, every zero check is also decided
        by the position. The tests play every example and check that each move is legal and that Black never had another one.
      </p>
      <p>
        This isn't best play. White could checkmate in one move from the start of every example, but follows the program instead. I don't
        know of any position where White's fastest win is to run a program.
      </p>

      <h2>The language</h2>
      <p>
        Programs use a small part of Python: whole numbers, <code>=</code>, <code>+=</code>, <code>-=</code>,{" "}
        <code>while</code>, <code>if</code>, <code>for i in range(n)</code>, and arithmetic. Numbers can be negative.
        Division only works by a fixed number, like <code>n // 2</code>. Use <code>plot(x, y)</code> to choose which two variables the
        king draws.
      </p>
      <p>
        Arrays have a fixed size: <code>a = [5, 2, 8]</code> or <code>a = [0] * 8</code>, then <code>a[i]</code>, <code>len(a)</code> and swaps like{" "}
        <code>a[i], a[j] = a[j], a[i]</code>. Each item is its own variable on the board. Reading <code>a[i]</code> asks "is i 0?", takes 1 and
        asks again until it gets there, so later items cost a few more moves. An index outside the array stops the program in stalemate.
      </p>
      <p>
        A program normally ends in checkmate. Use <code>stalemate()</code> to end it in stalemate instead, so the game itself can answer yes or no.
      </p>

      <h2>Earlier work</h2>
      <p>Others studied infinite chess and chess machines before this site.</p>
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

      {tracking && (
        <>
          <h2>Visitor counts</h2>
          <p>The site counts visits and which features get used, without cookies and without collecting anyone's code.</p>
        </>
      )}

      <h2>Credits</h2>
      <p>
        Chess pieces by Cburnett, used under the BSD license. Wood sounds by <a href="https://kenney.nl">Kenney</a>. Board colors follow lichess. Made by{" "}
        <a href="https://github.com/bling05">Branton Ling</a>; source on{" "}
        <a href="https://github.com/bling05/Turing-Complete-Chess">GitHub</a>.
      </p>
    </section>
  );
}
