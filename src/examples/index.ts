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
      "Place six queens on a 6 × 6 board so that no two share a rank, file or diagonal.",
      "Each tower is a file, and the queen's height is her rank. The program checks each queen against the ones before, and backs up when nothing fits.",
      "It ends on a2, b4, c6, d1, e3 and f5.",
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
      "Takes 1 from a and gives 1 to b, until a is 0.",
      "In the Machine view, a's queen goes down as b's goes up.",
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
      "Try changing n to 20 to see the stalemate.",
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
    ],
  },
  {
    id: "bubble-sort",
    speed: 4096,
    title: "Bubble sort",
    summary: "Eight queens in towers sort themselves by height, one swap at a time.",
    source: bubbleSort,
    views: both,
    opens: "machine",
    visual: "sort",
    explain: [
      "Sorts 8 numbers by swapping neighbors that are in the wrong order. The pair being compared is gold.",
      "After each pass the biggest number left has reached its place, shown in green.",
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
      "The area is π × 20 × 20 ÷ 4, or 100 × π ≈ 314. The count comes to 316.",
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
      "Whether each turn goes left or right comes from the step number in binary, kept as the bits b0 to b8.",
    ],
  },
];
