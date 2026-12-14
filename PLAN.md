# Turing Complete Chess: project plan

A website where you write a small program and watch a chess king carry it out on an infinite board. Every Black move is forced by the rules of chess. Checkmate means the program finished.

Status: milestones 0 to 10 are built and live.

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
- There is no fixed structure. The whole game uses about a dozen pieces: the Black king, a White king parked far away, six White rooks around the Black king, and one White knight per extra variable.

### Where the numbers live

- **The Black king holds two variables:** its column is one, its row is the other, at 2 squares per unit. Its path across the board draws a picture of those two numbers.
- **Every other variable is a White knight on its own lane:** the lanes run down and away from the king's area, and the knight hops one knight move per +1 or −1. Knights only attack nearby squares, so they never affect the king.
- **Shadow copies:** the two king variables also have a copy on a knight lane. A counter machine can only read a number by counting it down to zero. The counting happens on the copy, so the king only moves when its numbers really change and its trail stays clean.
- The program picks which two variables the king holds with `plot(a, b)`. Without `plot`, the first two variables are used.

### The rook prison

Six White rooks keep the king boxed in. Rooks attack whole rows and columns, so they can stay several squares away:

- **Two rooks cover the row above and the row below the king.**
- **Two rooks cover a column on each side,** leaving a two-square **pocket**. The king steps back and forth inside it, with exactly one legal move each turn, while White moves knights or rearranges rooks.
- **Two spare rooks** are used for turning corners.

| Gadget | Job |
|---|---|
| Pocket | King steps back and forth between two squares while White works elsewhere |
| Walk | One rook slides ahead to open the way, and a "chaser" rook follows one column behind so the king can't turn back |
| Turn | Spare rooks block one side and open the other so the king walks up or down instead |
| Tidy | Rooks slide back to their rest positions around the new pocket |
| Knight lane | A knight hops one step per +1 or −1 |
| Checkmate | One rook slides onto the king's row; the king is in check with nowhere to go |

### One program step on the board

- **King variable +1 or −1:** the king walks 2 squares into the next pocket, then the rooks tidy up. About 15 to 25 moves.
- **Knight variable +1 or −1:** White hops the knight; the king takes one step in its pocket. 2 moves.
- **"Is it zero?" and jumps:** no moves; the script already knows the answer.
- **Halt:** checkmate, in one move.

Every step is checked: tests replay whole programs and confirm that before each Black move, Black had exactly one legal move and it was the expected one.

This replaced an earlier idea of a repeating pattern of corridors and doors. Because White's moves come from a script anyway, the board doesn't need any fixed structure, and a handful of moving pieces is simpler and easier to check.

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

- **Numbers:** whole numbers, including negatives. Arithmetic matches real Python, so -7 // 2 is -4.
- **Statements:** `=`, `+=`, `-=`, `while`, `if` / `elif` / `else`, `for i in range(N):`, `plot(a, b)`.
- **Math:** `+`, `-` and `*` between variables and constants; `//` and `%` by a positive constant. `/` also works and means the same as `//`, since only whole numbers exist.
- **Comparisons:** `==`, `!=`, `<`, `<=`, `>`, `>=`, plus `and`, `or`, `not`.
- **Errors:** plain-English messages with line numbers, such as "line 4: can only multiply by a fixed number, like 3 * n".

### Added later

- **Negative numbers** (done): the machine gained a "jump if negative" instruction, knight lanes have a second track for values below zero, and the parked White pieces sit below and left of everywhere the king goes.
- **`*` between two variables** (done).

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
- **Axis labels on the board:** the board edges near the plot are labeled with the plotted variable names (for example "step" across and "n" up), with tick marks every unit.
- **Crosshair:** faint lines from the king to both axes, with the current values where they meet.

### Toggleable overlays

A "Layers" menu with switches, all off by default except the trail:

| Layer | Shows |
|---|---|
| Trail | the king's fading path; color by age or by which line of code was running |
| Unit grid | grid lines every unit (2 squares), so the board reads as a graph |
| Gadgets | each prison rook tinted by its current job (row cover, side cover, chaser, spare), with a small legend |
| Attacked squares | a heat map of every square the Black king can't step on. This shows why it's forced |
| Legal move | Black's one legal square glowing green, and White's last move as an arrow |
| Why forced | hover or tap any square next to the king to see which White piece covers it |
| Program step | a label over the king with the running line of code ("n = n // 2") |
| Visit heat map | units shaded by how often the king passed through |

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
  sim/        the rook prison gadgets, and playing a program as chess moves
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
- **Gadget tests:** every gadget is played in combination with the others. Each turn, White's move must be legal and Black must have exactly one legal move, the one the script expects.
- **End-to-end tests:** every example (including all 131,000 moves of the golden ratio) and a set of small programs are played move by move with these checks on, and the king's final square must match the interpreter's answer.
- **Live badge:** while you watch, the app recounts Black's legal moves on the actual position.

## 8. Milestones

Each milestone ends with something that works.

| # | Milestone | Done when |
|---|---|---|
| 0 | Setup | Vite app deploys to GitHub Pages, tests run in CI (done) |
| 1 | Language | parser, compiler to raw instructions and interpreter run every v1 example with correct results (done) |
| 2 | Chess core | sparse board, legal moves, check and mate pass rule tests (done) |
| 3 | Board view and gadget editor | pan and zoom work with mouse and touch; a dev page lets you place pieces and see Black's legal moves live (done) |
| 4 | Gadgets | every gadget in section 2 passes its tests (done) |
| 5 | Compile and play | "addition" plays end to end; random-program tests pass (done) |
| 6 | Playground | editor, errors, controls, timeline, variables panel with lane gauges, raw toggle, share links; works on a phone (done) |
| 7 | Home | front page hero, trail, checkmate moment, Layers menu with all overlays, footer (done; the Layers menu has trail, unit grid, axis labels, heat map, code line and why forced) |
| 8 | Examples page | all v1 examples, with cards (done) |
| 9 | Later examples | square root search (multiplying two variables), negative numbers, circle, π by area (done) |
| 10 | Launch polish | About page, speed, README, final check on phones and tablets (done) |
| 11 | Machine view | circuit-board view with register towers, zero-test stations and labelled parts; see section 11 (done) |

Milestones 1 to 3 don't depend on each other much and can move quickly. Milestone 4 is where the real thinking happens.

## 9. Risks

| Risk | Plan |
|---|---|
| Forced gadgets are hard to design. | Solved with the rook prison; every move of every example is checked by tests. |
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

## 11. Machine view (done)

A second way to watch a program. The Graph view shows *what* a program computes: the king's path draws the numbers. The Machine view shows *how*: the board is laid out like a circuit, every variable is a visible part, and the board itself decides every branch.

### The idea in one paragraph

A long corridor runs left to right. Above it stands a row of **register towers**, one per variable. Each tower is a White queen in a tube of White pawns, and the queen's height is the variable's value. The Black king is the machine's read/write head. It walks along the corridor to whichever register the program needs. To add 1, the queen steps up her tube. To ask "is it zero?", two knight **shutters** open, and the queen's line of attack decides whether the king's only legal move is left or right. White's moves are still scripted, but the answer to every "is it zero?" now comes from the position, not the script.

### What's different from the Graph view

| | Graph view | Machine view |
|---|---|---|
| King's square means | two variable values | which register the head is at |
| Variables | king position plus knights | a queen tower each, all alike |
| Branches decided by | the script | the board: a queen's line blocks one way out |
| Pieces | king, rooks, knights | king, queens, knights, rooks, pawns |
| Best for | pictures (golden ratio, circle, π) | logic (divisible by 3, GCD, addition) |

### Layout

Coordinates are relative to a station's corridor square K = (0, 0). Station r sits at K = 8r. The corridor is row 0.

| Part | Pieces | Squares | Job |
|---|---|---|---|
| Fences | 2 White rooks, far left | rows 1 and −1 | Each attacks its whole row, so the king can only move along row 0. Nothing else may ever stand on rows 1 or −1. |
| Walkers | 2 White rooks | row −3 | Each attacks one column of the corridor from below. Together they make the king's two-square pocket. |
| Register tower | 1 White queen | value v ≥ 1: (−1, 3 + v). Value 0: the dock (−3, 4) | Holds the value. |
| Tube | White pawns | column −2 from row 5 up, column 0 from row 3 up, to the highest value plus 6 | Stops the queen's lines from reaching the corridor. |
| Shields | White pawns | (−3, 2), (−3, 3), (−4, 3), (−3, 5), (−5, 4) | Stop the dock queen's other lines. |
| Shutter 1 | White knight | closed (−1, 3), open (1, 4) | Blocks the tower's downward line. |
| Shutter 2 | White knight | closed (−2, 3), open (−4, 4) | Blocks the dock's diagonal line. |
| Bishops | Two White bishops, on opposite colours | parked far right on row −4 | Deliver the final checkmate or stalemate. |
| White king | — | parked far away | Makes waiting moves, as now. |

Knights and pawns never attack the corridor from where they stand. That's why they're used for shutters, tubes and shields.

### Gadgets

Every gadget below is played on the real engine in `src/sim/machine.test.ts`. Black had exactly one legal move every turn, for values 0, 1, 2, 3 and 7. The pocket is {P, P + 1}, with walkers at P − 1 and P + 2 on row −3.

| Gadget | White moves, with Black's forced reply after each |
|---|---|
| Wait | White king shuffles. King swaps pocket squares. |
| Walk right to T (king on P) | front walker P+2 → T+2, king → P+1; then the back walker chases: P−1 → P, king → P+2, and so on until the king reaches T+1. |
| Walk left to T (king on P+1) | Mirror image: back walker P−1 → T−1, king → P; then the front walker chases the king left. |
| Register slide | Queen slides up or down its tube in one move, (−1, 3+v) → (−1, 3+w). To or from the dock (−3, 4) it stops at (−1, 4) on the way. King swaps pocket squares after each move. A run of identical steps in the code, like `a = 84`, is one slide. |
| Zero test (pocket {K, K+1}, king on K) | Shutter 1 opens, king → K+1. Shutter 2 opens, king → K (if the value is 0 this is a check from the dock queen). Back walker K−1 → K−3, king → **K−1 if zero, K+1 if not**. |
| Zero test, tidy if zero | front walker K+2 → K, king → K−2; shutter 2 closes, king → K−1; shutter 1 closes, king → K−2. Pocket is now {K−2, K−1}. |
| Zero test, tidy if not zero | shutter 1 closes, king → K; back walker K−3 → K−1, king → K+1; shutter 2 closes, king → K. Pocket {K, K+1}. |
| Halt (king on P) | First bishop dives down-left to where its diagonal reaches P, checking; king → P+1. Second bishop does the same for P+1. The pocket squares are opposite colours, so each bishop covers one. Checkmate. |
| Stalemate (king on P) | Only the second bishop dives, covering P+1 without check. |

Why the zero test is honest: White's three moves are the same whatever the value. If the value is 0, the dock queen's diagonal hits K+1, so the king must go left. Otherwise the tower queen's column hits K−1, so the king must go right.

### Compiling for the machine

- **Registers:** user variables and helper registers, with no plot shadows. Add `compile(source, { shadows: false })`.
- **Order:** stations in order of each register's first use, which keeps helpers next to their variables and shortens walks.
- **Instructions:** `inc` and `dec` walk to the station, then do a register step. `jz` walks there, then does the zero test. `jmp` needs no board moves. `halt` runs the halt gadget.
- **0 and up only:** the station handles values 0 and up. The machine view compiles with the older "stop at 0" arithmetic. That's `subtract`, `divide`, `branch` and the `for` loop from `git show ba04d97^:src/lang/compile.ts`, kept behind an `unsigned` option, with a saturating `dec` in the machine when `program.unsigned` is set. So it has no `jneg`.
- **When it's offered:** the view is available only when the unsigned run and the normal run end with the same user variables, and the run fits the move limit. Today that's addition, doubling, divisible by 3, GCD and golden ratio. The circle needs real negatives, and square root and π are too long, so those stay Graph only.

Measured plies with the chase walk, tower ordering and slides: addition 379, doubling 19k, GCD 161k, golden ratio 620k, circle 1.64M, square root 3.40M, π 3.88M. All fit the 5M limit.

**Added after milestone 11:**

- **Negative numbers:** a register that goes below zero gets a second, downward tower beside its first. Value = up − down, and at most one queen is off its dock. "Is it zero?" tests the up tower, then the down one. "Is it below zero?" tests the down tower. The unsigned compile is still used when it gives the same answers, since it's shorter.
- **Tower order:** pairwise swaps minimise the king's total walk, weighted by how often the program goes from one register to another.
- **Stalemate ending:** `stalemate()` and `checkmate()` end a program. The machine's second bishop covers pocket + 1; the graph prison's rook at (2, −4) steps to (1, −4). Divisible by 3 uses it to answer yes or no.

### Labelled parts and operations

The circuit style allows a **Parts** layer, on by default, that outlines and names every part of the machine:

- **Outlines:** each tower ("register a = 5"), each station's zero test, the corridor, the walkers ("carriage"), the fences and the bishops.
- **Active part:** the part doing the current gadget glows: walking, stepping a register or testing.
- **Operations:** the compiler records which operation each instruction belongs to. Examples: "add b into a", "copy", "clear", "compare a with b", "divide by 3", "multiply". It keeps a stack in `compile.ts` while it emits code. While an operation runs, one outline spans the towers it touches, with its name. For example, `a += b` outlines towers a and b and the corridor between them, labelled "add b into a". This shows registers acting together like an adder, even though underneath it's the king carrying one unit at a time.
- **Rays:** a second layer draws the queen's line during a zero test, so you can see which way it blocks.

### Engine work needed first

The machine view has thousands of pieces (golden ratio's tallest tower is about 2,600 pawns high). Today `isAttacked` checks every White piece, and long lines scan the whole board, which is too slow. The fix:

- **Line index:** `Board` keeps a sorted index of occupied squares per row, column and both diagonals.
- **Attacks:** `isAttacked` works backwards from the target square. It checks the 8 knight squares, 2 pawn squares and 8 king squares, then finds the nearest piece in each of the 8 directions with a binary search.
- **Path checks:** `pathClear` uses the same index.
- **Check:** keep the existing chess tests passing, and add one with thousands of pieces.

### Code structure

- `src/sim/machineStage.ts`: the layout and gadgets, plus a `verify` mode like `Stage`.
- `src/sim/machineRun.ts`: turns instructions into gadgets, with the same shape as `Run` (`stage`, `machine`, `moveCounts`, `done`).
- **Timeline:** `Timeline` takes a mode ("graph" or "machine") and builds the matching run.
- **Parts and operations:** each gadget records the part it used, and the compiler records operations, so the Parts layer can label them.
- **Viewer:** a Graph | Machine switch. The machine view's layers are Parts, Rays, Code line and Why forced. The trail is off, and the grid, axes and heat map are hidden.
- **Examples:** each example says which views it supports and which it opens in.

### Tests

- **Gadgets:** port the prototype into `src/sim/machine.test.ts`, covering walk right, walk left, register steps, the zero test for values 0 to 7 in both directions, and halt.
- **Examples:** every machine-eligible example plays with every move checked. At the end, each queen's height must match the machine's register value, and the position must be checkmate.
- **Random programs:** a few small random programs get the same check.
- **Eligibility:** the eligibility check matches the list above.

### Later ideas

- **Negative numbers in the machine:** a second tube for values below zero, plus a "is it negative?" sensor.
- **Shorter walks:** route jumps instead of walking straight along the corridor, or use a two-row corridor.
- **Graph-view gadget outlines:** the same Parts idea for the graph view's rook prison and knight lanes.

## 12. Arrays (plan)

Fixed-size arrays, so sorting and similar programs can be written. No new chess gadgets: every array slot is an ordinary register, and indexing is compiled into zero tests the board already does.

### Language

- `a = [5, 2, 8, 1]` makes an array of 4. `a = [0] * 8` makes 8 zeros. The size is fixed from then on; assigning a list of another size is an error.
- `a[i]` reads a slot anywhere a number can go, including inside another index: `a[b[i]]`.
- `a[i] = v`, `a[i] += v`, `a[i] -= v` write a slot.
- `len(a)` is the size, as a constant, so `for i in range(len(a)):` works.
- `x, y = y, x` and `a[i], a[j] = a[j], a[i]` swap: every value on the right is worked out first, then stored.
- A constant negative index counts from the end, like Python. An index outside the array while running stops the program with stalemate and the message "index out of range on line N".
- Arrays can't be plotted or copied whole (`b = a` is an error that says to copy slot by slot). At most 64 slots per array.

### Compiling

- Slot k of `a` is the register `a[k]`. Slots are made when the array is declared, in order, so they are named variables that keep their order in the machine view and stand side by side as a bar chart of queen towers.
- A constant index is just that register.
- A changing index is worked out into a temp t, then a chain: is t 0? If not, take 1 and ask again, up to the last slot. Each answer jumps to code for that one slot. If t is still not 0 after the last slot, or below 0, it's out of range. Reaching slot k costs k + 1 zero tests, so arrays stay small.
- Reads copy the chosen slot into the destination. Writes work out the value into a temp first, then go down the chain and move the temp into the chosen slot, so `a[i] = a[i] + a[j]` can't trip over itself.
- `len(a)` is replaced by the size before compiling, so it costs nothing.

### Showing it

- The variables table lists each slot as `a[0]`, `a[1]` and so on.
- Any program with an array gets a bar chart in the corner of the board, in both views. The slot the current instruction is reading or writing is highlighted.
- In the Machine view the towers of an array sit next to each other, so the towers themselves are a bar chart.

### Examples to try, measured before they go in

- Bubble sort of 8 small numbers. Candidate for the front page.
- Sieve of Eratosthenes: crossing out non-primes below 30.
- Rewrites that arrays might make shorter or cheaper: the dragon curve's bits (`b[k]` in a loop instead of a long `elif` chain), the busy beaver's tape as an array of cells, six queens with backtracking. Keep whichever versions are cheaper or much clearer at about the same cost.

### Checks

- The reference interpreter runs arrays too, and the random program tests include array reads, writes and swaps.
- Tests for out-of-range indexes, negative constant indexes, `len`, swaps and nested indexes.
- Every new example plays with every move checked, like the others.

## 13. Live board and sound (built)

### Live board

- Half a second after typing stops, the code is checked in a worker and the board is rebuilt. Measured: checking takes up to 130 ms, building under 40 ms.
- While the code has an error, the last working board stays up and the error shows under the editor.
- Two edits wait for Run in the Machine view: one that it can't show (the program doesn't finish, or runs too long), and one whose towers need more than 100,000 pieces.
- Run plays the program from the start.

### Building animation

Meant to feel like the builds in the LEGO movies: quick, snappy and heavy.

- Both views, with a checkbox in Layers. On by default, off for people who ask their device for less motion.
- **A newly loaded program is assembled from nothing.** The squares pop in from the middle, then the pieces arrive. An edit where most towers are new, like a paste, does the same.
- **Pieces arrive by their own moves.** Knights hop in from both sides, the queen takes a random route through open squares, pawns march up their files, and rooks, bishops and kings make their own moves. Every stop is an empty square in the final position.
- **Weight:** pieces pull back, shoot forward, stop dead and squash. A queen arrives last and slams down, which kicks up dust and bounces her tower. The view itself never shakes.
- **Small edits in the Machine view move only what changed.** Towers are matched by variable name. Leftovers are paired in order, so renaming a variable keeps its tower. Matched towers slide over and stretch or shrink from the top.
- **The front page's six queens board assembles once**, close up, then the camera pulls back to the whole machine and it starts running. Later loops skip it.
- Assembling takes about three seconds, an edit under two. Run waits for it; Play and seeking skip it.

### Single moves

- Pieces slide, and knights hop, when stepping by hand and at up to 16 moves/s.

### Sound

- A speaker button in the player, off by default and remembered. Small viewers are silent.
- Move and check sounds play up to 16 moves/s and when stepping by hand. Checkmate and stalemate play at any speed. Dragging the timeline is silent.
- Moves use wood sounds from Kenney's Impact Sounds (CC0), as WAV so every browser plays them. The notes for check and the endings are generated. Lichess's sounds are AGPL, so they can't be used here.

## 14. The program on the board

The Machine view keeps the numbers on the board, but the instructions live in White's script: two programs with the same variables can start from the same position. So the Machine view puts the instructions on the board too, like a stored-program computer. This began as a third view and is now the Machine view's default; programs that don't fit, and the front page, show only the towers.

- **Layout:** the Machine view's towers, then a shelf of pawns to the right with one room per instruction above it. A White queen on the shelf is the program counter: she stands under the instruction being run.
- **An instruction** is a symbol, then a stack of pawns counting out the tower, then a stack for the number (an amount, or the room to go to). Queen on a pawn adds, pawn on a queen subtracts, a lone queen clears, a knight tests for 0, a bishop jumps and two bishops stalemate. Checkmate is a gap in the shelf with nothing above it.
- **Endings:** at the gap the queen drops from row 3 to row 0 and mates along the empty corridor from any distance, in one move. For stalemate the carriage's right rook steps left, leaving the king unattacked with no move. No parked bishops are needed.
- **White reads the board.** `ProgramRun` looks at the pieces above the queen and at the queens' heights, never at the compiled code. Tests change pieces by hand and check that the answer changes: taking a pawn off the 15 in 15 × 8 gives 14 × 8.
- **The king only walks for tests.** He waits in his pocket the rest of the time, so runs take less than half the moves of the towers alone.
- **Why it's safe:** rows 1 and −1 stay empty, and the shelf blocks every line from the rooms down to the king's row.
- **Limits:** no negative numbers yet, and at most 40,000 pawns of instructions. Six queens, bubble sort and the sieve are too big; circle, π and the dragon curve use negative numbers.
- **What is still scripted:** White follows a rulebook, but it's the same one for every program. The board size still comes from running the program once first.
