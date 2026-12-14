import addition from "./addition.py?raw";
import circle from "./circle.py?raw";
import divisibleBy3 from "./divisible-by-3.py?raw";
import doubling from "./doubling.py?raw";
import gcd from "./gcd.py?raw";
import goldenRatio from "./golden-ratio.py?raw";
import pi from "./pi.py?raw";
import squareRoot from "./square-root.py?raw";

import type { View } from "../sim/timeline";

export type Example = { id: string; title: string; summary: string; source: string; views: View[]; opens: View };

const both: View[] = ["graph", "machine"];
const graph: View[] = ["graph"];

export const examples: Example[] = [
  { id: "addition", title: "Addition", summary: "The king walks a staircase as each unit moves from a to b.", source: addition, views: both, opens: "machine" },
  { id: "doubling", title: "Doubling", summary: "The king climbs an exponential curve.", source: doubling, views: both, opens: "machine" },
  { id: "divisible-by-3", title: "Divisible by 3?", summary: "Checkmate means yes, and stalemate means no.", source: divisibleBy3, views: both, opens: "machine" },
  { id: "golden-ratio", title: "Golden ratio", summary: "Fibonacci points line up along the golden-ratio slope.", source: goldenRatio, views: both, opens: "machine" },
  { id: "gcd", title: "Greatest common divisor", summary: "Euclid's method takes the smaller number from the bigger until they match.", source: gcd, views: both, opens: "machine" },
  { id: "square-root", title: "Square root search", summary: "Halving the gap between low and high finds the square root of 200.", source: squareRoot, views: graph, opens: "graph" },
  { id: "circle", title: "Circle", summary: "The king draws a circle, and one lap takes about 16 × π steps.", source: circle, views: both, opens: "machine" },
  { id: "pi", title: "π by area", summary: "The king fills a quarter circle, and the squares it covers come to about 100 × π.", source: pi, views: graph, opens: "graph" },
];
