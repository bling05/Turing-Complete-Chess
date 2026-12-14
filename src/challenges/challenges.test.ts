import { describe, expect, test } from "vitest";
import { check } from "../sim/check";
import { challenges } from ".";
import { checkChallenge } from "./check";

const golf = `a = 12
b = 12
total = 0
copy = 0
while b > 0:
    while a > 0:
        a -= 1
        copy += 1
        total += 1
    b -= 1
    if b > 0:
        while copy > 0:
            copy -= 1
            a += 1
            total += 1
        b -= 1
`;

const walk = (side: number, last = side) => `x = 0
y = 0
plot(x, y)
for i in range(${side}):
    x += 1
for i in range(${side}):
    y += 1
for i in range(${side}):
    x -= 1
for i in range(${last}):
    y -= 1
`;

// A right answer, and wrong ones with part of the message they should get.
const answers: Record<string, { right: string; wrong: [string, string][] }> = {
  "reach-100": {
    right: "n = 0\nfor i in range(5):\n    for j in range(4):\n        n += 5\n",
    wrong: [
      ["n = 100\n", "Line 1 has a number above 9"],
      ["n = 9\n", "n ended as 9, not 100"],
      ["m = 1\n", "no variable called n"],
    ],
  },
  "even-or-odd": {
    right: "n = 7\nwhile n > 1:\n    n -= 2\nif n == 1:\n    stalemate()\n",
    wrong: [
      ["n = 7\nstalemate()\n", "With n = 12, it ended in stalemate, not checkmate"],
      ["n = 7\nn += 1\nwhile n > 0:\n    n += 1\n", "didn't finish"],
      ["m = 7\nn = m\n", "Keep a line like n = 7"],
    ],
  },
  swap: {
    right: "a = 12\nb = 5\na += b\nb = a - b\na -= b\n",
    wrong: [
      ["a = 12\nb = 5\na, b = b, a\n", "Line 3 sets two variables at once"],
      ["a = 12\nb = 5\nc = a\na = b\nb = c\n", "third variable, c"],
      ["a = 12\nb = 5\na = 5\nb = 12\n", "With a = 3 and b = 9, a ended as 5"],
    ],
  },
  biggest: {
    right: "a = [3, 9, 4, 7, 1]\nbest = 0\nfor i in range(len(a)):\n    if a[i] > best:\n        best = a[i]\n",
    wrong: [
      ["a = [3, 9, 4, 7, 1]\nbest = a[1]\n", "With a = [8, 2, 5, 1, 6], best ended as 2, not 8"],
      ["a = [3, 9, 4, 7, 1]\nbest = 0\ni = 0\nwhile best < 10:\n    best = a[i]\n    i += 1\n", "the program stopped"],
    ],
  },
  reverse: {
    right: "a = [3, 9, 4, 7, 1]\na[0], a[4] = a[4], a[0]\na[1], a[3] = a[3], a[1]\n",
    wrong: [["a = [3, 9, 4, 7, 1]\na[0], a[4] = a[4], a[0]\n", "not [1, 7, 4, 9, 3]"]],
  },
  fibonacci: {
    right: "n = 7\nf = 0\nnext = 1\nfor i in range(n):\n    f, next = next, f + next\n",
    wrong: [["n = 7\nf = 13\n", "With n = 1, f ended as 13, not 1"]],
  },
  "perfect-square": {
    right: "n = 25\nodd = 1\nwhile n > 0:\n    n -= odd\n    odd += 2\nif n < 0:\n    stalemate()\n",
    wrong: [["n = 25\n", "With n = 24, it ended in checkmate, not stalemate"]],
  },
  "draw-a-square": {
    right: walk(6),
    wrong: [
      [walk(4), "at least 5 steps"],
      [walk(6, 3), "has a gap"],
      ["x = 0\ny = 0\nplot(x, y)\nfor i in range(5):\n    x += 1\n", "5 wide and 0 tall"],
      ["x = 0\ny = 0\nplot(x, y)\nfor i in range(6):\n    x += 1\n    y += 1\n", "cuts through"],
    ],
  },
  "move-golf": {
    right: golf,
    wrong: [
      ["a = 12\nb = 12\ntotal = 0\nwhile b > 0:\n    total += a\n    b -= 1\n", "Get it under 6,000"],
      ["a = 12\nb = 12\ntotal = 144\n", "With a = 7 and b = 9, total ended as 144, not 63"],
    ],
  },
};

describe.each(challenges)("$title", (challenge) => {
  const { right, wrong } = answers[challenge.id];

  test("the right answer passes and fits the Machine view", () => {
    expect(checkChallenge(challenge, right)).toMatchObject({ passed: true });
    expect(check(right)).toHaveProperty("machine.instrs");
  });

  test("wrong answers fail and say why", () => {
    for (const [source, message] of wrong) {
      const result = checkChallenge(challenge, source);
      expect(result.passed).toBe(false);
      expect(result.message).toContain(message);
    }
  });

  test("the starter code runs but isn't already solved", () => {
    expect(check(challenge.starter)).toHaveProperty("program");
    expect(checkChallenge(challenge, challenge.starter).passed).toBe(false);
  });
});
