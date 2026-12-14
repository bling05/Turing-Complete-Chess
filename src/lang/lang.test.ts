import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { examples } from "../examples";
import { compile } from "./compile";
import { LangError } from "./lexer";
import { run, type Program } from "./machine";
import { isRaw, parseRaw } from "./raw";
import { formatProgram } from "./machine";
import { interpret } from "./reference";

function userVars(program: Program, regs: Record<string, number>) {
  return Object.fromEntries(program.vars.map((name) => [name, regs[name]]));
}

function compileAndRun(source: string) {
  const program = compile(source);
  const state = run(program);
  expect(state.halted).toBe(true);
  return userVars(program, state.regs);
}

function errorOf(source: string) {
  try {
    compile(source);
  } catch (error) {
    if (error instanceof LangError) return { line: error.line, message: error.message };
    throw error;
  }
  throw new Error("expected a compile error");
}

describe("examples", () => {
  const expected: Record<string, Record<string, number>> = {
    addition: { a: 0, b: 8 },
    doubling: { step: 6, value: 64, i: 5 },
    "divisible-by-3": { n: 0, steps: 7 },
    "golden-ratio": { a: 1597, b: 2584, i: 7 },
    gcd: { a: 6, b: 6 },
    "binary-search": { secret: 173, low: 173, high: 174, step: 0 },
    circle: { x: 64, y: 0, steps: 50, below: 1 },
    "bubble-sort": { n: 8, i: 6, j: 0, ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((v, k) => [`a[${k}]`, v])) },
    sieve: { p: 6, k: 30, ...Object.fromEntries(Array.from({ length: 30 }, (_, n) => [`prime[${n}]`, [2, 3, 5, 7, 11, 13, 17, 19, 23, 29].includes(n) ? 1 : 0])) },
    pi: { r: 20, inside: 316, x: 4, y: 20, gap: -40 },
    "six-queens": { done: 1, a: 2, b: 4, c: 6, d: 1, e: 3, f: 5 },
    "dragon-curve": { x: 32, y: 32, dx: -1, dy: 0, b0: 1, b1: 1, b2: 1, b3: 1, b4: 1, b5: 1, b6: 1, b7: 1, b8: 1, more: 0, turn: 0, t: 0 },
    "busy-beaver": { head: 8, steps: 14, state: 0, bit: 1, go: 1, ones: 6, i: 12, ...Object.fromEntries([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0].map((v, k) => [`tape[${k}]`, v])) },
  };

  for (const example of examples) {
    it(example.title, () => {
      const result = compileAndRun(example.source);
      expect(result).toEqual(expected[example.id]);
      expect(result).toEqual(interpret(example.source));
    });
  }

  it("plots the named variables", () => {
    expect(compile(examples.find((e) => e.id === "addition")!.source).plot).toEqual(["a", "b"]);
  });
});

describe("language", () => {
  it.each([
    ["x = 7 // 2", { x: 3 }],
    ["x = 7 / 2", { x: 3 }],
    ["x = 7 % 3", { x: 1 }],
    ["x = 3 - 8", { x: -5 }],
    ["x = -3\ny = -x * 2", { x: -3, y: 6 }],
    ["x = 4\nx -= 9", { x: -5 }],
    ["x = -7\na = x // 2\nb = x % 2", { x: -7, a: -4, b: 1 }],
    ["x = -3\ny = 4\nz = x * y\nw = y * x\nv = x * x", { x: -3, y: 4, z: -12, w: -12, v: 9 }],
    ["x = -2\na = x < 0\nb = x > -3\nc = x == -2", { x: -2, a: 1, b: 1, c: 1 }],
    ["n = -2\ns = 0\nfor i in range(n):\n    s += 1", { n: -2, s: 0, i: 0 }],
    ["n = 10\nx = n - 3 * 2", { n: 10, x: 4 }],
    ["n = 10\nx = n % 4 + n // 4", { n: 10, x: 4 }],
    ["n = 5\nn = n * 3 + n", { n: 20 }],
    ["n = 5\nn += n", { n: 10 }],
    ["n = 5\nn -= n - 2", { n: 2 }],
    ["a = 4\nb = 0\nx = a and b", { a: 4, b: 0, x: 0 }],
    ["a = 4\nb = 0\nx = b or a", { a: 4, b: 0, x: 4 }],
    ["a = 4\nx = not a", { a: 4, x: 0 }],
    ["a = 3\nb = 5\nx = a < b", { a: 3, b: 5, x: 1 }],
    ["n = 0\nwhile n < 4:\n    n += 1\n    if n == 3: pass\nwhile n:\n    n -= 1\nwhile not n: n = 9", { n: 9 }],
    ["x = 0\nif x:\n    x = 1\nelif x == 0:\n    x = 2\nelse:\n    x = 3", { x: 2 }],
    ["s = 0\nfor i in range(4):\n    s += i", { s: 6, i: 3 }],
    ["# comment\nx = 1  # trailing\n\nif x:\n\ty = x", { x: 1, y: 1 }],
  ])("%s", (source, expected) => {
    expect(compileAndRun(source)).toEqual(expected);
  });

  it("defaults plot to the first two variables", () => {
    expect(compile("p = 1\nq = 2\nr = 3").plot).toEqual(["p", "q"]);
  });
});

describe("raw code", () => {
  it("runs the raw listing of every example", () => {
    for (const example of examples) {
      const program = compile(example.source);
      const listing = [`PLOT ${program.plot.join(" ")}`, ...formatProgram(program)].join("\n");
      expect(isRaw(listing)).toBe(true);
      const raw = parseRaw(listing);
      expect(raw.plot).toEqual(program.plot);
      expect(userVars(program, run(raw).regs)).toEqual(userVars(program, run(program).regs));
    }
  });

  it("reads labels, comments and PLOT", () => {
    const program = parseRaw("# count to 3\nPLOT b a\nINC a\nINC a\nINC a\ntop: JZ a end\nDEC a\nINC b\nJMP top\nend:");
    expect(program.plot).toEqual(["b", "a"]);
    expect(run(program).regs).toEqual({ a: 0, b: 3 });
  });

  it("isn't confused by Python", () => {
    expect(isRaw("inc = 3")).toBe(false);
    expect(isRaw(examples[0].source)).toBe(false);
  });

  it.each([
    ["INC", 1, "INC needs a register"],
    ["JZ a", 1, "JZ needs a register and a label"],
    ["JMP nowhere", 1, "no label called nowhere"],
    ["INC a\nFOO a", 2, "isn't an instruction"],
    ["INC a\nPLOT a c", 2, "c is never used"],
  ])("%s", (source, line, message) => {
    try {
      parseRaw(source);
    } catch (error) {
      expect(error).toBeInstanceOf(LangError);
      expect((error as LangError).line).toBe(line);
      expect((error as LangError).message).toContain(message);
      return;
    }
    throw new Error("expected an error");
  });
});

describe("errors", () => {
  it.each([
    ["x = 1.5", 1, "only whole numbers"],
    ["y = x + 1", 1, "x is used before"],
    ["x = 1\ny = x // -2", 2, "positive number"],
    ["x = 1\ny = 3 // x", 2, "divide by a fixed number"],
    ["x = 4 // 0", 1, "divide by zero"],
    ["print(1)", 1, "print isn't needed"],
    ["x = 1\n  y = 2", 2, "unexpected indentation"],
    ["while x\n    pass", 1, 'expected ":"'],
    ["if True:\nx = 1", 2, "indented block"],
    ["else:\n    pass", 1, 'needs an "if"'],
    ["x = 1\nif x < 2 < 3: pass", 2, "chained comparisons"],
    ["for i in range(3):\n    i = 2", 2, "can't change i"],
    ["x = 1\nplot(x, y)", 2, "y is never given a value"],
    ["range = 3", 1, "reserved word"],
    ["x = 1 $ 2", 1, 'unexpected character "$"'],
  ])("%s", (source, line, message) => {
    const error = errorOf(source);
    expect(error.line).toBe(line);
    expect(error.message).toContain(message);
  });
});

describe("random programs match the reference interpreter", () => {
  const vars = ["x", "y", "z"];

  const expr: fc.Memo<string> = fc.memo((depth) => {
    const leaf = fc.oneof(fc.integer({ min: -9, max: 9 }).map(String), fc.constantFrom(...vars));
    if (depth <= 1) return leaf;
    const sub = expr(depth - 1);
    const small = fc.integer({ min: 1, max: 4 });
    return fc.oneof(
      leaf,
      fc.tuple(sub, fc.constantFrom("+", "-", "==", "!=", "<", "<=", ">", ">=", "and", "or"), sub).map(([a, op, b]) => `(${a} ${op} ${b})`),
      fc.tuple(small, sub).map(([c, a]) => `(${c} * ${a})`),
      fc.tuple(sub, sub).map(([a, b]) => `(${a} * ${b})`),
      sub.map((a) => `(-${a})`),
      fc.tuple(sub, fc.constantFrom("//", "%"), small).map(([a, op, c]) => `(${a} ${op} ${c})`),
      sub.map((a) => `(not ${a})`),
    );
  });

  const block: fc.Memo<string[]> = fc.memo((depth) => {
    const assign = fc
      .tuple(fc.constantFrom(...vars), fc.constantFrom("=", "+=", "-="), expr(3))
      .map(([name, op, value]) => [`${name} ${op} ${value}`]);
    const indent = (lines: string[]) => lines.map((l) => `    ${l}`);
    const statement =
      depth <= 1
        ? assign
        : fc.oneof(
            assign,
            fc.tuple(expr(2), block(depth - 1), block(depth - 1)).map(([cond, a, b]) => [`if ${cond}:`, ...indent(a), "else:", ...indent(b)]),
            fc.tuple(fc.integer({ min: 0, max: 3 }), block(depth - 1)).map(([n, body]) => [`for i${depth} in range(${n}):`, ...indent(body)]),
          );
    return fc.array(statement, { minLength: 1, maxLength: 3 }).map((stmts) => stmts.flat());
  });

  const program = fc
    .tuple(fc.integer({ min: -6, max: 6 }), fc.integer({ min: -6, max: 6 }), fc.integer({ min: -6, max: 6 }), block(3))
    .map(([x, y, z, body]) => [`x = ${x}`, `y = ${y}`, `z = ${z}`, ...body].join("\n"));

  it("agree on every variable", () => {
    fc.assert(
      fc.property(program, (source) => {
        let expected: Record<string, number>;
        try {
          expected = interpret(source, 20_000);
        } catch {
          return true;
        }
        if (Object.values(expected).some((v) => Math.abs(v) > 5_000)) return true;
        const compiled = compile(source);
        const state = run(compiled, 5_000_000);
        if (!state.halted) return true;
        const filled = Object.fromEntries(compiled.vars.map((name) => [name, expected[name] ?? 0]));
        expect(userVars(compiled, state.regs)).toEqual(filled);
      }),
      { numRuns: 2000 },
    );
  });
});

describe("unsigned code for the machine view", () => {
  it.each(examples.filter((e) => !["circle", "dragon-curve", "pi", "busy-beaver"].includes(e.id)).map((e) => [e.id, e.source]))("%s ends the same", (_, source) => {
    const signed = run(compile(source));
    const program = compile(source, { shadows: false, unsigned: true });
    expect(program.instrs.some((i) => i.op === "jneg")).toBe(false);
    expect(program.temps.some((t) => t.endsWith("'"))).toBe(false);
    const unsigned = run(program);
    for (const name of program.vars) expect(unsigned.regs[name]).toBe(signed.regs[name]);
  });

  it("stops at zero", () => {
    const state = run(compile("x = 3\nx -= 5\ny = 2 - 7", { unsigned: true }));
    expect(state.regs.x).toBe(0);
    expect(state.regs.y).toBe(0);
  });

  it("labels operations with the registers they touch", () => {
    const program = compile("a = 2\nb = 3\na += b", { shadows: false, unsigned: true });
    const add = program.operations!.find((o) => o.label === "add b into a")!;
    expect(add.regs).toEqual(expect.arrayContaining(["a", "b"]));
    expect(program.instrs.some((i) => i.operation !== undefined && program.operations![i.operation].label === "add b into a")).toBe(true);
  });
});

describe("endings", () => {
  it("stops at checkmate() or stalemate()", () => {
    const source = "n = 4\nwhile n > 0:\n    n -= 1\n    if n == 2:\n        stalemate()\nn = 9";
    const state = run(compile(source));
    expect(state.halted).toBe(true);
    expect(state.stalemate).toBe(true);
    expect(state.regs.n).toBe(2);
    expect(interpret(source)).toEqual({ n: 2 });
    expect(run(compile("x = 1\ncheckmate()\nx = 2")).stalemate).toBeFalsy();
    expect(formatProgram(compile(source)).some((line) => line.includes("STALEMATE"))).toBe(true);
    expect(run(parseRaw("INC a\nSTALEMATE")).stalemate).toBe(true);
  });
});

describe("arrays", () => {
  const final = (source: string) => {
    const state = run(compile(source));
    expect(state.halted).toBe(true);
    return state;
  };

  it("reads, writes and measures items", () => {
    const source = "a = [5, 2, 8]\nb = [0] * 4\nx = a[1] + a[2]\nfor i in range(len(a)):\n    b[i] = a[i] * 2\nb[-1] += len(b)\ny = a[a[1] - 1]";
    const expected = interpret(source);
    expect(expected).toMatchObject({ x: 10, y: 2, "b[0]": 10, "b[3]": 4 });
    expect(compileAndRun(source)).toEqual(expected);
  });

  it("swaps plain variables and items", () => {
    const source = "x = 1\ny = 2\nx, y = y, x\na = [3, 4, 5]\ni = 0\na[i], a[2] = a[2], a[i]\ni, a[i] = 2, 9";
    const expected = interpret(source);
    expect(expected).toMatchObject({ x: 2, y: 1, "a[0]": 5, "a[2]": 9 });
    expect(compileAndRun(source)).toEqual(expected);
  });

  it("sorts with bubble sort", () => {
    const source = [
      "a = [5, 1, 4, 2, 3]",
      "n = len(a)",
      "for i in range(n - 1):",
      "    for j in range(n - 1 - i):",
      "        if a[j] > a[j + 1]:",
      "            a[j], a[j + 1] = a[j + 1], a[j]",
    ].join("\n");
    const result = compileAndRun(source);
    expect([0, 1, 2, 3, 4].map((k) => result[`a[${k}]`])).toEqual([1, 2, 3, 4, 5]);
    expect(run(compile(source, { shadows: false, unsigned: true })).regs["a[0]"]).toBe(1);
  });

  it("stops in stalemate when an index is out of range", () => {
    const state = final("a = [1, 2]\ni = 2\nx = a[i]\nx = 7");
    expect(state.stalemate).toBe(true);
    expect(state.error).toBe("a[i] is out of range on line 3");
    expect(state.regs.x).toBe(0);
    expect(final("a = [1, 2]\ni = 0 - 1\na[i] = 3").error).toContain("out of range");
  });

  it.each([
    ["a = [1, 2]\na = [1, 2, 3]", 2, "can't change size"],
    ["a = [1, 2]\nx = a", 2, "is an array"],
    ["a = [1, 2]\na = 3", 2, "is an array"],
    ["x = 1\ny = x[0]", 2, "isn't an array"],
    ["a = [1, 2]\nx = a[2]", 2, "out of range"],
    ["a = [1, 2]\nplot(a)", 2, "only plain variables can be plotted"],
    ["x = 1\nx = [1]", 2, "already a plain variable"],
    ["x = a[0]\na = [1]", 1, "before it's given a list"],
    ["n = 3\na = [0] * n", 2, "fixed number"],
    ["x, y = 1", 1, "2 names on the left but 1 values"],
  ])("explains a mistake: %s", (source, line, message) => {
    const error = errorOf(source);
    expect(error.line).toBe(line);
    expect(error.message).toContain(message);
  });

  const index = fc.tuple(fc.constantFrom("x", "y", "a[0]", "a[1]", "3", "2"), fc.integer({ min: 0, max: 3 })).map(([e, k]) => `(${e} + ${k}) % 4`);
  const value = fc.oneof(fc.integer({ min: -5, max: 5 }).map(String), index.map((i) => `a[${i}]`), fc.constantFrom("x", "y", "x - y"));
  const statement = fc.oneof(
    fc.tuple(index, fc.constantFrom("=", "+=", "-="), value).map(([i, op, v]) => `a[${i}] ${op} ${v}`),
    fc.tuple(fc.constantFrom("x", "y"), value).map(([name, v]) => `${name} = ${v}`),
    fc.tuple(index, index).map(([i, j]) => `a[${i}], a[${j}] = a[${j}], a[${i}]`),
    fc.tuple(index, value).map(([i, v]) => `x, a[${i}] = a[${i}], ${v}`),
  );
  const program = fc
    .tuple(fc.array(fc.integer({ min: -4, max: 4 }), { minLength: 4, maxLength: 4 }), fc.array(statement, { minLength: 1, maxLength: 6 }))
    .map(([items, body]) => [`a = [${items.join(", ")}]`, "x = 1", "y = 2", ...body].join("\n"));

  it("random array programs match the reference interpreter", () => {
    fc.assert(
      fc.property(program, (source) => {
        expect(compileAndRun(source)).toEqual(interpret(source));
      }),
      { numRuns: 500 },
    );
  });
});
