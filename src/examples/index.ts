import addition from "./addition.py?raw";
import divisibleBy3 from "./divisible-by-3.py?raw";
import doubling from "./doubling.py?raw";
import gcd from "./gcd.py?raw";
import goldenRatio from "./golden-ratio.py?raw";

export type Example = { id: string; title: string; summary: string; source: string };

export const examples: Example[] = [
  { id: "addition", title: "Addition", summary: "The king walks a staircase as each unit moves from a to b.", source: addition },
  { id: "doubling", title: "Doubling", summary: "The king climbs an exponential curve.", source: doubling },
  { id: "divisible-by-3", title: "Divisible by 3?", summary: "Checkmate on the zero line means yes.", source: divisibleBy3 },
  { id: "golden-ratio", title: "Golden ratio", summary: "Fibonacci points line up along the golden-ratio slope.", source: goldenRatio },
  { id: "gcd", title: "Greatest common divisor", summary: "Euclid's method takes the smaller number from the bigger until they match.", source: gcd },
];
