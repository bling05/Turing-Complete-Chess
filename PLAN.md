# Turing Complete Chess: project plan

A website where you write a small program and watch a chess king carry it out on an infinite board. Every Black move is forced by the rules of chess. Checkmate means the program finished.

Status: planning. Nothing is built yet.

## 1. Goals

- A portfolio piece and a fun proof of concept that is shared publicly.
- Someone with no computer science background should understand the front page in a few seconds.
- Every move on the board is a legal chess move, and the app can prove Black had exactly one legal move each turn.

### Non-goals

- Making White's moves forced too, so the position computes with no script. That is an open research problem, not a portfolio project.
- Accounts, saving to a server, multiplayer. The site is static, so there is no backend and nothing to pay for.
- Playing chess against the computer.

### The honest claim

The site will say this, in plain words:

> White plays the moves the compiler works out from your program. Black never has a choice: the rules of chess leave it exactly one legal move every turn.

## 2. How it works

### The board

- An infinite board, stored as a list of occupied squares, never as a grid.
- The board is built from repeating tiles called **cells**. Because the tiles repeat, the whole infinite board exists from the start as a formula: given any square, the code can say what piece sits there. A separate list records the squares that have changed since the start. Nothing ever has to be "grown."

### Where the numbers live

- **The Black king holds two variables:** its cell column is one, its cell row is the other. Its path across the board draws a picture of those two numbers.
- **Every other variable lives on a marker lane:** a long strip of board with one White rook. The rook's distance along the lane is the value. Lanes sit far from the king's area and are walled in so the rooks can't affect anything else.
- **Shadow copies:** the two king variables also have a copy on a marker lane. A counter machine can only read a number by counting it down to zero. The counting happens on the copy, so the king only moves when its numbers really change and its trail stays clean.
- The program picks which two variables the king holds with `plot(a, b)`. Without `plot`, the first two variables are used.

### Gadgets

A gadget is a small, pre-built arrangement of pieces that does one job. Each one comes with a short script of White moves and the Black replies those moves force.

| Gadget | Job |
|---|---|
| Waiting room | King steps back and forth between two squares while White works elsewhere |
| Door | One White move opens a way out of the waiting room and closes the way back, so the king still has only one move |
| Corridor | King walks from one cell to the next, one square per turn, with no way to turn back |
| Cell | A waiting room with four doors (left, right, up, down) joined to its neighbors by corridors |
| Edge cell | A cell on the zero line, missing the door that would cross it. This is how "is it zero?" becomes a place on the board |
| Marker lane | A rook moving one square for +1 or −1, plus an end wall at zero |
| Mating net | The final position: White delivers checkmate wherever the king stands |

The cell design is the key simplification. Since White's moves come from a script, every cell is the same 4-way junction. The program's logic lives in the script, not in the shape of the board. Cells stay small (around 10×10 squares) and the board is one repeating pattern.

### One program step on the board

- **King variable +1:** White opens the right-hand door; the king walks the corridor into the next cell's waiting room; White closes the door behind it. About 20 to 40 moves.
- **Marker variable +1:** White moves the rook one square; the king takes one step in its waiting room. 2 moves.
- **"Is it zero?":** for a king variable, edge cells make it physical. For a marker, the rook reaching the end wall decides which door White opens.
- **Halt:** White builds the mating net around the king's current cell, and checkmate ends the game.

After every step, the board returns to a **canonical state**: king in a waiting room, doors closed, rooks at their values. This means the board at any step can be rebuilt from just the variables' values, which makes the timeline scrubber instant.

### Chess rules used

- **Normal rules:** standard moves, alternating turns, no moving into check, checkmate ends the game.
- **Kings:** exactly one king each. The White king sits far away and is never involved.
- **Black has only its king,** so its only choices are king moves.
- **Not used, because the board has no edges or the rules would end long runs early:** castling, en passant, promotion, the 50-move rule, threefold repetition. The infinite chess literature makes the same adjustments.

## 3. The language

People write a small piece of Python, the language most beginners learn first. Anything you learn here carries over to real Python and the other way around. The compiler turns it into the counter-machine instructions the board actually runs (`INC`, `DEC`, `JZ`, `JMP`, `HALT`). A "show raw instructions" toggle reveals that version and highlights the running line.

```python
a = 1
b = 1
plot(a, b)
for i in range(8):
    a += b
    b += a
```

This is the golden ratio example: the king hops through (1, 1), (2, 3), (5, 8), (13, 21)… and ends at (1597, 2584).

The program ending is the checkmate, so there is no `halt` to write.

### Version 1 features

- **Numbers:** whole numbers, 0 and up. Subtraction stops at 0 (5 − 8 = 0). This is the one place it differs from real Python.
- **Statements:** `=`, `+=`, `-=`, `while`, `if` / `elif` / `else`, `for i in range(N):`, `plot(a, b)`.
- **Math:** `+` and `-` between variables and constants; `*`, `//` and `%` by a constant. `/` also works and means the same as `//`, since only whole numbers exist.
- **Comparisons:** `==`, `!=`, `<`, `<=`, `>`, `>=`, plus `and`, `or`, `not`.
- **Errors:** plain-English messages with line numbers, such as "line 4: can only multiply by a fixed number, like 3 * n".

### Added later

- **Negative numbers** (needed for the circle): the king walks left of and below the center lines, and those cells are mirrored.
- **`*` between two variables** (needed for square-root search).

### Raw mode

The Playground also accepts raw counter-machine code directly, for people who want it.

## 4. The website

Three pages and an About page, all on one static site hosted on GitHub Pages.

### Home

- **Hero:** the golden ratio example runs on its own. The king hops through Fibonacci points that line up along the golden-ratio slope, with a readout of b ÷ a closing in on 1.618, then gets checkmated.
- **Pitch:** one line, plus buttons to Examples and Playground.
- **How it works:** three short points, with addition (the king walking a straight diagonal) as the illustration.
- **Footer:** a small "made by Branton Ling" with a link to GitHub, on every page.

### Examples

- A grid of cards, each with a picture and one sentence.
- Each one opens in the viewer and has an "Open in Playground" button.

### Playground

- Code editor on the left, board on the right.
- Run, pause, step and reset controls.
- Share button: the program is stored in the link, so no server is needed.

### About

- How it works in more depth, and what "Turing complete" means.
- The honest claim, plus credit to prior work (Hamkins and others, cp4space).

### Phones

Works on phones from the start, not added at the end:
- **Board:** drag to pan, pinch to zoom.
- **Playground:** the editor and board stack vertically instead of sitting side by side.
- **Controls:** buttons big enough to tap.

### The viewer (shared by all pages)

- **Board:** pan and zoom from single squares out to the whole run. When zoomed far out, pieces become dots and the trail stays sharp.
- **Fading trail** of the king's path, plus a minimap.
- **Gadget highlighting:** the gadget being used lights up.
- **Variables panel:** live values, with the plotted two marked.
- **Code panel:** the running line highlighted.
- **Timeline scrubber** with speeds from one move at a time up to thousands of program steps per second.
- **Rules badge:** "Black has 1 legal move". This is computed live by the move generator on the real board, not taken on trust.

### Checkmate moment

When the program ends: the king flashes red, the screen shakes briefly, and confetti falls. That's all.

### Variable display

- **Variables panel:** each variable as a large number that ticks as it changes, with a small sparkline of its history. The two plotted variables are marked.
- **Lane gauges:** each marker lane drawn as a slider bar in the panel, mirroring the rook on the board, so the side-lane numbers are visible without panning away.
- **Axis labels on the board:** the board edges near the plot are labeled with the plotted variable names (for example "step" across and "n" up), with tick marks in cell units.
- **Crosshair:** faint lines from the king to both axes, with the current values where they meet.

### Toggleable overlays

A "Layers" menu with switches, all off by default except the trail:

| Layer | Shows |
|---|---|
| Trail | the king's fading path; color by age or by which line of code was running |
| Cell grid | outlines of every cell, so the board reads as a graph |
| Gadgets | each gadget tinted by type: waiting rooms, doors, corridors, lanes, mating net, with a small legend |
| Attacked squares | a heat map of every square the Black king can't step on. This shows why it's forced |
| Legal move | Black's one legal square glowing green, and White's last move as an arrow |
| Why forced | hover or tap any square next to the king to see which White piece covers it |
| Program step | a label over the king with the running line of code ("n = n // 2") |
| Visit heat map | cells shaded by how often the king passed through |

### Other touches

- **Camera:** follow the king, or free pan. Free pan switches to follow again after a few seconds idle.
- **Motion:** at high speed, the king leaves a soft blur instead of jumping.
- **Theme:** dark only, in the style of lichess's dark theme (near-black background, soft grey text).
- **Board style:** lichess's default brown board (light squares `#f0d9b5`, dark `#b58863`), lichess-style last-move highlight and red glow on check. It fades to the dark background when zoomed out, so the trail stands out.
- **Pieces:** the cburnett set, the same one lichess uses by default. It's available from Wikimedia Commons under a BSD-style option, which works with MIT; credit Colin M.L. Burnett on the About page. Check the license on the exact files before adding them. The site borrows lichess's look only, never its name or logo.

## 5. Examples

The golden ratio example doubles as the Home page hero.

### Version 1

| Example | King plots | What you see |
|---|---|---|
| Addition | a, b | straight diagonal into the edge |
| Doubling | step, value | exponential curve |
| Divisible by 3? | n, step | checkmate square gives the answer |
| Golden ratio | a, b | Fibonacci points hugging the golden-ratio line |
| Euclid's GCD | a, b | staircase into the diagonal |

### Later

| Example | King plots | What you see |
|---|---|---|
| Square root search | low, high | halving staircase to the diagonal |
| Circle (Minsky) | x, y | a ring, with a π estimate from counting steps per lap |
| π by area | x, y | the king fills a quarter circle; π ≈ 4 × inside ÷ total |

## 6. Code structure

TypeScript, Vite and React, kept idiomatic and simple. This is the most common setup for interactive websites today, so the code is familiar to anyone who looks at the repo, and it's the best-documented path if you want to learn and edit it yourself. TypeScript is JavaScript with labels on what kind of data each thing holds, which catches mistakes before the site runs. Everything runs in the browser, so no server language is needed.

```
src/
  lang/       parser, compiler to raw instructions, plain interpreter
  chess/      sparse board, move generator, check and mate
  gadgets/    gadget layouts and their move scripts
  compiler/   program + gadgets -> board formula and move scripts
  sim/        playback, timeline, runs in a Web Worker
  verify/     "exactly one legal move" and other checks
  ui/         board view, editor, panels, timeline
  pages/      Home, Examples, Playground, About
  examples/   example programs
```

| Tool | Use | Why |
|---|---|---|
| Vite + React | site | common, simple, fast builds |
| Canvas 2D | board drawing | only visible squares are drawn |
| CodeMirror 6 | code editor | small, MIT licensed |
| Vitest + fast-check | tests | unit tests plus random-program testing |
| GitHub Actions | deploy | builds and publishes to GitHub Pages on every push to main |

We write our own chess rules code. Existing libraries (chess.js, chessops) only handle 8×8 boards, and infinitechess.org's code is AGPL, which would override the MIT license.

Piece images: the cburnett set (see "Other touches" in section 4).

## 7. How correctness is checked

- **The interpreter is ground truth.** It runs programs directly with no chess involved.
- **Gadget tests:** every gadget's script is checked in every position it can appear (middle of the board, edges, corners, next to every kind of neighbor). Each turn, White's move must be legal and Black must have exactly one legal move, the one the script expects.
- **No leaks:** every rook, bishop and queen line must hit a blocker inside its own area. On an infinite board that is what stops gadgets from interfering with each other.
- **End-to-end tests:** generate random programs and small inputs, play them out move by move on the real board, and check the result matches the interpreter.
- **Live badge:** while you watch, the app recounts Black's legal moves on the actual position.

## 8. Milestones

Each milestone ends with something that works.

| # | Milestone | Done when |
|---|---|---|
| 0 | Setup | Vite app deploys to GitHub Pages, tests run in CI |
| 1 | Language | parser, compiler to raw instructions and interpreter run every v1 example with correct results |
| 2 | Chess core | sparse board, legal moves, check and mate pass rule tests |
| 3 | Board view and gadget editor | pan and zoom work with mouse and touch; a dev page lets you place pieces and see Black's legal moves and line leaks live |
| 4 | Gadgets | every gadget in section 2 passes its tests (the hardest milestone) |
| 5 | Compile and play | "addition" plays end to end; random-program tests pass |
| 6 | Playground | editor, errors, controls, timeline, variables panel with lane gauges, raw toggle, share links; works on a phone |
| 7 | Home | front page hero, trail, checkmate moment, Layers menu with all overlays, footer |
| 8 | Examples page | all v1 examples, with cards |
| 9 | Later examples | square root search (multiplying two variables), negative numbers, circle, π by area |
| 10 | Launch polish | About page, speed, README, final check on phones and tablets |

Milestones 1 to 3 don't depend on each other much and can move quickly. Milestone 4 is where the real thinking happens.

## 9. Risks

| Risk | Plan |
|---|---|
| Forced gadgets are hard to design. The tricky part is stopping the king from stepping backward and opening a door without giving it two choices. | Gadget editor with live feedback. Use White's freedom: checks and pieces that follow the king. If stuck, a small brute-force search over piece placements in a tiny area. |
| Runs take millions of moves. The golden ratio example likely needs over a million. | Playback runs at the program-step level and only works out individual moves near what you're watching. The canonical state makes jumping around instant. |
| Drawing a board hundreds of thousands of squares across | Draw only what's on screen; switch to dots and a trail when zoomed out. |
| The circle and π add negative numbers and division | Left until last; v1 launches without them if needed. |
| Overclaiming | The honest claim goes on the site, and the live rules badge backs it up. |

## 10. Decisions

- **Site code:** TypeScript, Vite and React. **In-app language:** a small piece of Python.
- **Subtraction:** stops at 0 until negative numbers are added.
- **Phones:** supported from the start.
- **Credit:** a small "made by Branton Ling" footer.
- **Look:** dark theme only, lichess-style board colors and cburnett pieces. Checkmate is a flashing red king, a screen shake and confetti.
- **Examples:** addition, doubling, divisible by 3, golden ratio and GCD in v1; square root search, circle and π by area later. The golden ratio is the Home hero. No Collatz.
- **MVP:** milestones 0 to 8, meaning the full site with the five v1 examples.
- **Commits:** small lowercase commits pushed straight to main. GitHub Pages is turned on once the first deploy works.
