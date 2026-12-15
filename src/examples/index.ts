import addition from "./addition.py?raw";
import divisibleBy3 from "./divisible-by-3.py?raw";
import gcd from "./gcd.py?raw";
import pi from "./pi.py?raw";
import sixQueens from "./six-queens.py?raw";
import bubbleSort from "./bubble-sort.py?raw";
import { dragonSource } from "./dragon";

import type { View } from "../sim/timeline";
import type { VisualKind } from "../ui/Visual";

export type Example = { id: string; title: string; summary: string; source: string; views: View[]; opens: View; explain: string[]; visual?: VisualKind; speed?: number };

// Playback speed in moves per second, so a run takes about a minute at most.

const both: View[] = ["graph", "machine"];

export const examples: Example[] = [
  {
    id: "six-queens",
    speed: 4096,
    title: "Six queens",
    summary: "Queens search for a way to place six queens that don't attack each other.",
    source: sixQueens,
    views: ["machine"],
    opens: "machine",
    visual: "queens",
    explain: [
      "The queens puzzle on a 6 × 6 board: place six queens so that no two share a rank, file or diagonal.",
      "Each variable is a file, a to f, and its value is the queen's rank. Placing each queen, the program checks it against the ones before, and backs up when nothing fits.",
      "The towers are themselves queens. When it ends, their heights read 2, 4, 6, 1, 3, 5: queens on a2, b4, c6, d1, e3 and f5, which is a solution.",
      "So queens on an infinite board solve a puzzle about queens on a small one.",
    ],
  },
  {
    id: "addition",
    title: "Addition",
    summary: "The king walks a staircase as each unit moves from a to b.",
    source: addition,
    views: both,
    opens: "machine",
    explain: [
      "Adds 5 and 3 the slow way: take 1 from a and give 1 to b, until a is 0.",
      "In the Machine view, a and b are queens in towers. Watch a's queen go down and b's go up, one square at a time.",
      "Each time round the loop, the zero test asks if a is 0 yet. The queen's line leaves the king only one square to step to, and that square picks the branch.",
      "In the Graph view, the king stands on (a, b), so the run draws a staircase from (5, 3) to (0, 8).",
    ],
  },
  {
    id: "divisible-by-3",
    speed: 256,
    title: "Divisible by 3?",
    summary: "Checkmate means yes, and stalemate means no.",
    source: divisibleBy3,
    views: both,
    opens: "machine",
    explain: [
      "Takes 3 away from n until less than 3 is left. If nothing is left, n was divisible by 3.",
      "The answer is how the game ends: checkmate means yes, stalemate means no.",
      "Try changing n to 20 to see the stalemate. For checkmate, the queen under the steps drops and attacks the king. For stalemate, the carriage closes so he can't move.",
    ],
  },
  {
    id: "gcd",
    speed: 1024,
    title: "Greatest common divisor",
    summary: "Euclid's method takes the smaller number from the bigger until they match.",
    source: gcd,
    views: both,
    opens: "machine",
    visual: "gcd",
    explain: [
      "Euclid's method from about 300 BC: keep taking the smaller number from the bigger one until they're equal.",
      "84 and 30 end at 6, the biggest number that divides both.",
      "Even comparing a with b is a loop of single steps, since the machine can only add 1, take away 1 and check for 0.",
    ],
  },
  {
    id: "bubble-sort",
    speed: 4096,
    title: "Bubble sort",
    summary: "Queen towers sort themselves into order, one swap at a time.",
    source: bubbleSort,
    views: both,
    opens: "machine",
    visual: "sort",
    explain: [
      "Sorts 8 numbers by swapping neighbors that are in the wrong order. The picture shows the pair being compared in gold.",
      "After each pass the biggest number left has reached its place, shown in green.",
      "Each item of the array is its own tower of queens in the Machine view, so the towers are a bar chart that sorts itself.",
      "Reading a[j] when j can change is a chain of zero tests: is j 0? If not, take 1 and ask again. Items further along cost a few more moves.",
      "It ends with a = [1, 2, 3, 4, 5, 6, 7, 8].",
    ],
  },
  {
    id: "pi",
    speed: 4096,
    title: "π by area",
    summary: "The king walks the edge of a quarter circle, and the squares inside come to about 100 × π.",
    source: pi,
    views: both,
    opens: "machine",
    visual: "pi",
    explain: [
      "Counts the squares inside a quarter circle of radius 20, row by row.",
      "x is the width of the current row. Going up a row, x steps in until it's back inside the circle, so the king walks the circle's edge.",
      "A quarter circle's area is π × 20 × 20 ÷ 4, so the count comes out near 100 × π.",
      "It ends with inside = 316, close to 100 × π ≈ 314.",
    ],
  },
  {
    id: "dragon-curve",
    speed: 1024,
    title: "Dragon curve",
    summary: "The king draws the famous Heighway dragon fractal.",
    source: dragonSource(9),
    views: both,
    opens: "graph",
    visual: "path",
    explain: [
      "Fold a strip of paper in half nine times, unfold it, and open every crease to a right angle. The shape is the dragon curve.",
      "Turn number n is left or right depending on n in binary: find its lowest 1, and look at the bit just above it.",
      "The step number is kept as 9 bits, b0 to b8, that count up like an odometer. Working it out from a plain number would take 8 million moves instead of 47 thousand.",
      "The king walks all 512 segments in one unbroken path, and never goes over the same stretch twice.",
    ],
  },
];
