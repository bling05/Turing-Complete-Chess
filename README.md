# Turing Complete Chess

Write a small program and watch a chess king run it on an infinite board, using only legal moves.

**Live site:** https://bling05.github.io/Turing-Complete-Chess/

White's moves are scripted by the program, and Black never has more than one legal move. Checkmate means the program finished.

<p>
  <img src="docs/six-queens.gif" alt="The Machine view solving the six queens puzzle, with queen towers for each variable and a small board showing the queens" width="65%">
  <img src="docs/dragon-curve.gif" alt="The dragon curve drawn by the Black king's path" width="30%">
</p>

Left: queen towers solving the six queens puzzle. Right: the Heighway dragon, drawn by the Black king's path.

<p>
  <img src="docs/bubble-sort.gif" alt="The Playground running bubble sort to checkmate: the code, the array as queen towers, and a bar chart sorting itself" width="100%">
</p>

Bubble sort in the Playground.

## Turing Completeness

A counter machine has a few registers that hold whole numbers, and three instructions: add 1, take away 1, and jump if a register is zero. Marvin Minsky proved in 1961 that this is enough to compute anything a Turing machine can, as long as the numbers can grow without limit.

This site builds a Minsky register machine using the geometry of chess:

1. Your program compiles to counter-machine code, which you can see with "Raw instructions".
2. Each register is a distance on the board: a queen's height in the Machine view, or the Black king's column or row in the Graph view.
3. Each instruction is a short sequence of moves. The board has no edges, so a number can grow as large as it needs to.
4. In the Machine view, the queen's position decides which way the king steps, and that answers the zero test.
5. When the program halts, a queen checkmates the king.

This isn't best play: White could checkmate in one move from the start of every example.

## Features

- Python-style code editor with whole numbers and fixed-size arrays
- Two views: Machine, with queens in towers, and Graph, where the king's path draws a picture
- Seven examples, from addition to six queens
- Nine challenges to solve with your own programs
- A move log, and a button to save a short video of any run

## Running locally

```
npm install
npm run dev
```

`npm test` replays every example and checks the moves.

## Credits

Chess pieces by Cburnett (BSD license, see `public/pieces/LICENSE.md`). Wood sounds by Kenney (CC0). Board colors follow lichess. Site built with Claude.

The register machine is Marvin Minsky's (1961). Earlier work on infinite chess: [3D chess is Turing-complete](https://cp4space.hatsya.com/2013/04/05/3d-chess-is-turing-complete/) by Adam P. Goucher, [Transfinite game values in infinite chess](https://arxiv.org/abs/1302.4377) by C. D. A. Evans and Joel David Hamkins, and [Universality of Infinite Chess](https://arxiv.org/abs/2602.14277) by Matthew Bolan and Andreas Tsevas.

## License

MIT
