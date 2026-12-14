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

      <h2>The honest version</h2>
      <p>
        White's moves are scripted by the program, and every Black move is forced. Nobody is choosing good moves; the
        rules of chess just leave no other choice. The tests check every move of every example: each is legal, and each Black move is the only one it had.
      </p>

      <h2>The language</h2>
      <p>
        Programs use a small part of Python: whole numbers, <code>=</code>, <code>+=</code>, <code>-=</code>,{" "}
        <code>while</code>, <code>if</code>, <code>for i in range(n)</code>, and arithmetic. Numbers can be negative.
        Division only works by a fixed number, like <code>n // 2</code>. Use <code>plot(x, y)</code> to choose which two variables the
        king draws.
      </p>

      <h2>Credits</h2>
      <p>
        Chess pieces by Cburnett, used under the BSD license. Board colors follow lichess. Made by{" "}
        <a href="https://github.com/bling05">Branton Ling</a>; source on{" "}
        <a href="https://github.com/bling05/Turing-Complete-Chess">GitHub</a>.
      </p>
    </section>
  );
}
