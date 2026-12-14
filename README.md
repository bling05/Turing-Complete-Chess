# Turing Complete Chess

Write a small program and watch a chess king run it on an infinite board, using only legal moves.

**Live site:** https://bling05.github.io/Turing-Complete-Chess/

White's moves are scripted by the program, and every Black move is forced. When the program finishes, Black is checkmated.

## Features

- Python-style code editor with whole numbers, including negatives
- Examples: addition, doubling, divisibility, the golden ratio, GCD, binary search, bubble sort, the sieve of Eratosthenes, a circle, π by area, six queens, the dragon curve and a busy beaver
- Fixed-size arrays (`a = [5, 2, 8]`, `a[i]`, `len(a)`, swaps), each item its own tower, with a bar chart beside the board
- A move log in algebraic notation, with checks, mates and disambiguation
- A ? button on each example that explains how it works
- Live pictures for some examples: the six queens on a small board, Euclid's squares for GCD, the π area filling in, the busy beaver's tape, and the drawing beside the Machine view for the circle and dragon curve
- A Machine view where each variable is a queen in a tower and the board decides every zero test
- Negative numbers in the Machine view, using a second tower that counts down
- Programs can end in checkmate or stalemate, so the game itself can answer yes or no
- A halting bishop pair that delivers the final mate
- A zoom slider, and a Fit button that frames every part
- Layers for a unit grid, axis labels, a heat map and the running line of code
- Playback from 1 to 65,536 moves per second
- Shareable links for your own programs
- Works on phones

## Running locally

```
npm install
npm run dev
```

`npm test` runs the tests, which check that every Black move is the only legal move.

## Credits

Chess pieces by Cburnett (BSD license, see `public/pieces/LICENSE.md`). Board colors follow lichess.

## License

MIT
