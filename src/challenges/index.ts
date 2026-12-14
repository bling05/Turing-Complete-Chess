import type { Program } from "../lang/machine";
import { tokenize } from "../lang/lexer";
import type { View } from "../sim/timeline";

// Values for the lines at the top of the program that the check swaps out.
export type Inputs = Record<string, number | number[]>;
// Final values, or how the game must end.
export type Expected = Inputs | "checkmate" | "stalemate";

export type Challenge = {
  id: string;
  title: string;
  goal: string;
  hint: string;
  starter: string;
  view?: View;
  inputs: Inputs[];
  expect?: (inputs: Inputs) => Expected;
  // Why the code itself breaks the rules, if it does.
  rule?: (source: string, program: Program) => string | undefined;
  // The king's path in the Graph view has to be a square outline.
  square?: boolean;
  // The most chess moves allowed, counted in the Machine view.
  maxMoves?: number;
};

const number = (value: Inputs[string]) => value as number;
const list = (value: Inputs[string]) => value as number[];

function fibonacci(n: number) {
  let [a, b] = [0, 1];
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
}

const LISTS: Inputs[] = [{ a: [3, 9, 4, 7, 1] }, { a: [8, 2, 5, 1, 6] }, { a: [1, 2, 3, 4, 5] }, { a: [4, 4, 2, 0, 4] }];

export const challenges: Challenge[] = [
  {
    id: "reach-100",
    title: "Reach 100",
    goal: "Get n to 100 without writing a number above 9.",
    hint: "Adding 5 twenty times gets there, but you can't write 20. A loop inside a loop can.",
    starter: "n = 0\n",
    inputs: [{}],
    expect: () => ({ n: 100 }),
    rule: (source) => {
      const big = tokenize(source).find((t) => t.kind === "number" && t.value > 9);
      return big && `Line ${big.line} has a number above 9.`;
    },
  },
  {
    id: "even-or-odd",
    title: "Even or odd",
    goal: "End in checkmate if n is even, and stalemate if it's odd.",
    hint: "Take 2 away until you can't. What's left tells you.",
    starter: "n = 7\n\n# your code here\n",
    inputs: [{ n: 7 }, { n: 12 }, { n: 1 }, { n: 2 }, { n: 31 }],
    expect: ({ n }) => (number(n) % 2 === 0 ? "checkmate" : "stalemate"),
  },
  {
    id: "swap",
    title: "Swap",
    goal: "Swap a and b without a third variable, and without a, b = b, a.",
    hint: "If a holds both numbers added together, you can work out either one from the other.",
    starter: "a = 12\nb = 5\n\n# your code here\n",
    inputs: [{ a: 12, b: 5 }, { a: 3, b: 9 }, { a: 7, b: 7 }, { a: 0, b: 4 }],
    expect: ({ a, b }) => ({ a: b, b: a }),
    rule: (source, { vars }) => {
      const extra = vars.find((name) => name !== "a" && name !== "b");
      if (extra) return `It uses a third variable, ${extra}.`;
      const several = source.split("\n").findIndex((text) => /^[^=#(]*,[^=#]*=/.test(text));
      return several < 0 ? undefined : `Line ${several + 1} sets two variables at once.`;
    },
  },
  {
    id: "biggest",
    title: "Biggest in the list",
    goal: "Put the biggest number in the list into best.",
    hint: "Walk along the list, and keep the biggest number you've seen so far.",
    starter: "a = [3, 9, 4, 7, 1]\nbest = 0\n\n# your code here\n",
    inputs: LISTS,
    expect: ({ a }) => ({ best: Math.max(...list(a)) }),
  },
  {
    id: "reverse",
    title: "Reverse the list",
    goal: "Turn the list back to front.",
    hint: "Swap the two ends, then move inwards.",
    starter: "a = [3, 9, 4, 7, 1]\n\n# your code here\n",
    inputs: LISTS,
    expect: ({ a }) => ({ a: [...list(a)].reverse() }),
  },
  {
    id: "fibonacci",
    title: "Fibonacci",
    goal: "Put the nth Fibonacci number into f. They go 1, 1, 2, 3, 5, 8, and each is the sum of the two before it.",
    hint: "Keep the last two numbers, and replace them n times.",
    starter: "n = 7\nf = 0\n\n# your code here\n",
    inputs: [{ n: 7 }, { n: 1 }, { n: 2 }, { n: 10 }],
    expect: ({ n }) => ({ f: fibonacci(number(n)) }),
  },
  {
    id: "perfect-square",
    title: "Perfect square",
    goal: "End in checkmate if n is a square number, and stalemate if it isn't.",
    hint: "Square numbers are sums of odd numbers: 1, 1 + 3, 1 + 3 + 5 and so on.",
    starter: "n = 25\n\n# your code here\n",
    inputs: [{ n: 25 }, { n: 24 }, { n: 1 }, { n: 2 }, { n: 16 }, { n: 35 }],
    expect: ({ n }) => (Number.isInteger(Math.sqrt(number(n))) ? "checkmate" : "stalemate"),
  },
  {
    id: "draw-a-square",
    title: "Draw a square",
    goal: "Make the king walk the outline of a square, at least 5 steps on each side.",
    hint: "x goes right, then y goes up, then x comes back, then y comes back.",
    starter: "x = 0\ny = 0\nplot(x, y)\n\nfor i in range(5):\n    x += 1\n",
    view: "graph",
    inputs: [{}],
    square: true,
  },
  {
    id: "move-golf",
    title: "Move golf",
    goal: "Put a × b into total, using fewer than 6,000 chess moves for 12 × 12 in the Machine view.",
    hint: "Adding a to total uses a up, so a copy has to be kept and moved back. What if the next round used the copy instead?",
    starter: "a = 12\nb = 12\ntotal = 0\n\nwhile b > 0:\n    total += a\n    b -= 1\n",
    inputs: [{ a: 12, b: 12 }, { a: 7, b: 9 }, { a: 5, b: 1 }, { a: 4, b: 6 }],
    expect: ({ a, b }) => ({ total: number(a) * number(b) }),
    maxMoves: 5999,
  },
];
