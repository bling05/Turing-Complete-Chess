export default function About() {
  return (
    <section className="prose">
      <h1>About</h1>

      <h2>What it is</h2>
      <p>
        Turing Complete Chess turns a small program into a chess position on an infinite board. Playing out the
        position runs the program, and checkmate means the program finished.
      </p>

      <h2>How the board computes</h2>
      <p>
        The Black king's square stores two numbers: how far right it is, and how far up. Other numbers are stored as
        White knights on their own lanes.
      </p>
      <p>
        Six White rooks keep the king boxed into a two-square pocket. White moves the rooks so that Black always has
        exactly one legal move, which slides the king to its next square.
      </p>
      <p>
        Moving the pocket one step changes a number by one. Checking whether a number is zero or negative is just looking at where
        the king is. That is enough to run any counter-machine program, which is a known Turing complete model.
      </p>

      <h2>Machine view</h2>
      <p>The Machine view lays the same program out like a circuit.</p>
      <p>Each variable is a White queen in a tube of pawns, and her height is its value.</p>
      <p>The Black king walks along a corridor below the towers, boxed in by two rooks that act as a carriage.</p>
      <p>Adding or taking away 1 moves a queen one square, and adding a fixed number like 84 slides her there in one move.</p>
      <p>
        To check for zero, two knights step aside. If the queen is at the bottom, her line covers the king's right, so it must step left.
        Otherwise her line covers its left, so it must step right.
      </p>
      <p>White plays the same three moves either way, so the position decides which way the program goes.</p>
      <p>A variable that goes below zero gets a second tower that counts down.</p>
      <p>Checking for "below zero" works like the zero test, on that second tower.</p>
      <p>The towers are arranged so variables used together sit close, which keeps the king's walks short.</p>
      <p>Multiplying, dividing and comparing are all loops of these same steps.</p>
      <p>At the end, two bishops dive in from the right. Each covers one of the king's two squares, so it's checkmate. For stalemate(), only one comes.</p>
      <p>It's offered for programs that aren't too long to play.</p>

      <h2>What is scripted and what is forced</h2>
      <p>
        White's moves are scripted by the program, and every Black move is forced. Nobody is choosing good moves; the
        rules of chess just leave no other choice. In the Machine view, every zero check is also decided by the position. The tests check every move of every example: each is legal, and each Black move is the only one it had.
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

      <h2>Credits</h2>
      <p>
        Chess pieces by Cburnett, used under the BSD license. Wood sounds by <a href="https://kenney.nl">Kenney</a>. Board colors follow lichess. Made by{" "}
        <a href="https://github.com/bling05">Branton Ling</a>; source on{" "}
        <a href="https://github.com/bling05/Turing-Complete-Chess">GitHub</a>.
      </p>
    </section>
  );
}
