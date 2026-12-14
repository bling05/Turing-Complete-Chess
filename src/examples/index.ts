import addition from "./addition.py?raw";
import busyBeaver from "./busy-beaver.py?raw";
import circle from "./circle.py?raw";
import divisibleBy3 from "./divisible-by-3.py?raw";
import doubling from "./doubling.py?raw";
import gcd from "./gcd.py?raw";
import goldenRatio from "./golden-ratio.py?raw";
import pi from "./pi.py?raw";
import sixQueens from "./six-queens.py?raw";
import binarySearch from "./binary-search.py?raw";
import bubbleSort from "./bubble-sort.py?raw";
import sieve from "./sieve.py?raw";
import { dragonSource } from "./dragon";

import type { View } from "../sim/timeline";
import type { VisualKind } from "../ui/Visual";

export type Example = { id: string; title: string; summary: string; source: string; views: View[]; opens: View; explain: string[]; visual?: VisualKind };

const both: View[] = ["graph", "machine"];

export const examples: Example[] = [
  {
    id: "six-queens",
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
    id: "doubling",
    title: "Doubling",
    summary: "The king climbs an exponential curve.",
    source: doubling,
    views: both,
    opens: "machine",
    explain: [
      "Doubles a number six times: 1, 2, 4, 8, 16, 32, 64. It's the wheat and chessboard story, one square at a time.",
      "Doubling is a loop: each unit of value turns into two.",
      "So each doubling takes twice as many moves as the last, and the Graph view's curve bends sharply upward.",
    ],
  },
  {
    id: "divisible-by-3",
    title: "Divisible by 3?",
    summary: "Checkmate means yes, and stalemate means no.",
    source: divisibleBy3,
    views: both,
    opens: "machine",
    explain: [
      "Takes 3 away from n until less than 3 is left. If nothing is left, n was divisible by 3.",
      "The answer is how the game ends: checkmate means yes, stalemate means no.",
      "Try changing n to 20 to see the stalemate. At the end, the halting bishop pair comes in: both bishops for checkmate, only one for stalemate.",
    ],
  },
  {
    id: "golden-ratio",
    title: "Golden ratio",
    summary: "Fibonacci points line up along the golden-ratio slope.",
    source: goldenRatio,
    views: both,
    opens: "machine",
    visual: "golden",
    explain: [
      "Builds Fibonacci numbers by adding each one to the last: 1, 1, 2, 3, 5, 8, 13 and on.",
      "Neighbours in the sequence get closer and closer to the golden ratio, about 1.618.",
      "In the Graph view, every corner of the king's path is a pair of neighbours, so the corners line up along a line of that slope.",
      "In the Machine view, b's tower ends up about 2,600 squares tall.",
    ],
  },
  {
    id: "gcd",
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
    id: "binary-search",
    title: "Binary search",
    summary: "Finds a secret number from 0 to 255 in 8 guesses.",
    source: binarySearch,
    views: both,
    opens: "machine",
    visual: "search",
    explain: [
      "Finds the secret number 173 by guessing, like a game of higher or lower.",
      "Each guess is low + step, the middle of the range. The half without the secret is thrown away, and step is halved.",
      "8 guesses are enough for 256 numbers, since halving 256 eight times leaves 1.",
      "Even the comparison is a loop of single steps, since the machine can only add 1, take away 1 and check for 0.",
    ],
  },
  {
    id: "bubble-sort",
    title: "Bubble sort",
    summary: "Queen towers sort themselves into order, one swap at a time.",
    source: bubbleSort,
    views: both,
    opens: "machine",
    explain: [
      "Sorts 8 numbers by swapping neighbors that are in the wrong order.",
      "Each item of the array is its own tower of queens in the Machine view, so the towers are a bar chart that sorts itself.",
      "Reading a[j] when j can change is a chain of zero tests: is j 0? If not, take 1 and ask again. Items further along cost a few more moves.",
      "It ends with a = [1, 2, 3, 4, 5, 6, 7, 8].",
    ],
  },
  {
    id: "sieve",
    title: "Sieve of Eratosthenes",
    summary: "Crosses out multiples to leave the primes below 30.",
    source: sieve,
    views: both,
    opens: "machine",
    explain: [
      "Finds the primes below 30 the way Eratosthenes did over 2,000 years ago.",
      "Every number starts as 1. For each prime p, every multiple from p × p up is set to 0.",
      "It can stop at p = 6, since every non-prime below 30 has a factor of 5 or less.",
      "The 1s left are 2, 3, 5, 7, 11, 13, 17, 19, 23 and 29.",
    ],
  },
  {
    id: "circle",
    title: "Circle",
    summary: "The king draws a circle, and one lap takes about 16 × π steps.",
    source: circle,
    views: both,
    opens: "machine",
    visual: "path",
    explain: [
      "Draws a circle with only adding and dividing, using a trick from early computer graphics.",
      "Each step nudges x by a little of y, then y by a little of the new x. The point goes round and comes back to where it started.",
      "x and y go below zero, so in the Machine view each has a second tower that counts down.",
    ],
  },
  {
    id: "pi",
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
  {
    id: "busy-beaver",
    title: "Busy beaver",
    summary: "A Turing machine runs inside the chess machine and writes six ones.",
    source: busyBeaver,
    views: both,
    opens: "machine",
    visual: "beaver",
    explain: [
      "A Turing machine reads and writes 0s and 1s on a tape. The busy beaver is the one that writes the most 1s before stopping, for its number of states.",
      "This is a 3-state champion. It runs 14 steps and leaves 6 ones.",
      "The tape is an array of 13 cells, and head is the cell being read. In the Machine view each cell is its own tower of queens.",
      "So a Turing machine runs on a counter machine, which runs on chess.",
    ],
  },
];
