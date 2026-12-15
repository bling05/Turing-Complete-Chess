# Turing Complete Chess

Write a small program and watch a chess king run it on an infinite board, using only legal moves.

**Live site:** https://bling05.github.io/Turing-Complete-Chess/

White's moves are scripted by the program, and every Black move is forced. Together they run a Minsky register machine. When the program finishes, Black is checkmated.

<p>
  <img src="docs/six-queens.png" alt="The Machine view solving the six queens puzzle, with queen towers for each variable and a small board showing the queens" width="60%">
  <img src="docs/dragon-curve.png" alt="The dragon curve drawn by the Black king's path" width="35%">
</p>

Left: queen towers solving the six queens puzzle, with the current guess on the small board. Right: the Heighway dragon fractal, drawn by the Black king's path.

<p>
  <img src="docs/binary-search.png" alt="The Playground running binary search: the code, the array as queen towers, a bar chart of the range still in play, and the move log" width="100%">
</p>

Binary search in the Playground: each item of the array is a queen tower, the chart shows the range still in play, and the move log lists every move.

## Turing Completeness

A counter machine has a few registers that hold whole numbers, and three instructions: add 1, take away 1, and jump if a register is zero. Marvin Minsky proved in 1961 that this is enough to compute anything a Turing machine can, as long as the numbers can grow without limit.

This site builds a counter machine out of chess:

1. Your program compiles to counter-machine code, which you can see with "Raw instructions".
2. Each register is a distance on the board. In the Machine view it's a queen's height in a tower of pawns. In the Graph view the Black king's column and row hold two registers.
3. Each instruction is a short sequence of moves in which Black always has exactly one legal move.
4. The board has no edges, so a number can grow as large as it needs to.
5. In the Machine view, the position answers every zero test: whether the queen is at the bottom of her tower decides which way the king is forced to step.
6. When the program halts, a queen drops onto the king's row and checkmates him from any distance. If the steps are on the board, that queen is the program counter.

White's moves are written by the compiler, not chosen by an engine. The claim is that the run is a game of legal moves in which every Black move is forced, and in the Machine view every branch is decided by the position. The tests check this for every move of every example.


### What is and isn't known

- **Flat infinite board, White's moves scripted, Black's forced:** this site, checked by its tests but not peer reviewed.
- **3D infinite board, same kind of claim:** Adam Goucher sketched a counter machine in 2013, as an informal blog post.
- **Best play:** a position where White can only force mate by running the program. As far as we know nobody has built one, in 2D or 3D. On a flat board with finitely many pieces, it's tied to an open question: whether anyone can always tell if White can force a win.
- **Finite board:** a board of fixed size has only so many positions, so it can't be Turing complete.

## Features

- Python-style code editor with whole numbers, including negatives
- Examples: addition, doubling, divisibility, the golden ratio, GCD, binary search, bubble sort, the sieve of Eratosthenes, a circle, π by area, six queens and the dragon curve, with visualizations
- Fixed-size arrays (`a = [5, 2, 8]`, `a[i]`, `len(a)`, swaps), each item its own tower, with a bar chart beside the board
- A move log in algebraic notation, with checks, mates and disambiguation
- A Machine view where each variable is a queen in a tower and the board decides every zero test
- The program laid out on the board in pieces, step by step, with a queen as the program counter (for programs that are small enough and have no negative numbers)
- Negative numbers in the Machine view, using a second tower that counts down
- Programs can end in checkmate or stalemate, so the game itself can answer yes or no
- A queen that ends every program with checkmate along the king's row
- Challenges to solve by writing your own programs
- Save a short video of any run

## What this site adds

- A chess counter machine on a normal flat board
- Every Black move is his only legal move, and the tests check this for every example
- In the Machine view, the position decides every zero test
- A compiler that turns Python-style code into chess positions

## Running locally

```
npm install
npm run dev
```

`npm test` runs the tests, which check that every Black move is the only legal move.

## Credits

Chess pieces by Cburnett (BSD license, see `public/pieces/LICENSE.md`). Wood sounds by Kenney (CC0). Board colors follow lichess.

Counter machines are Marvin Minsky's (1961). Earlier work on infinite chess: [3D chess is Turing-complete](https://cp4space.hatsya.com/2013/04/05/3d-chess-is-turing-complete/) by Adam P. Goucher, [Transfinite game values in infinite chess](https://arxiv.org/abs/1302.4377) by C. D. A. Evans and Joel David Hamkins, and [Universality of Infinite Chess](https://arxiv.org/abs/2602.14277) by Matthew Bolan and Andreas Tsevas.

## License

MIT
