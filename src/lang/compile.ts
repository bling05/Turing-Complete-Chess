import { applyArith, applyCompare, type CompareOp, type Expr, type Stmt } from "./ast";
import { LangError } from "./lexer";
import type { Instr, Program } from "./machine";
import { parse } from "./parser";

type Label = { pos: number };
type Draft =
  | { op: "inc" | "dec"; reg: string; line: number }
  | { op: "jz" | "jneg"; reg: string; target: Label; line: number }
  | { op: "jmp"; target: Label; line: number }
  | { op: "halt"; line: number };
type Outcome = "lt" | "eq" | "gt";

const MAX_CONSTANT = 100_000;
const MAX_INSTRUCTIONS = 200_000;

const OUTCOMES: Record<CompareOp, Outcome[]> = {
  "==": ["eq"],
  "!=": ["lt", "gt"],
  "<": ["lt"],
  "<=": ["lt", "eq"],
  ">": ["gt"],
  ">=": ["gt", "eq"],
};

export function constValue(e: Expr): number | undefined {
  if (e.kind === "num") return e.value;
  if (e.kind !== "arith") return undefined;
  const a = constValue(e.left);
  const b = constValue(e.right);
  if (a === undefined || b === undefined) return undefined;
  if ((e.op === "//" || e.op === "%") && b === 0) throw new LangError(e.line, "can't divide by zero");
  return applyArith(e.op, a, b);
}

function mentions(e: Expr, name: string): boolean {
  switch (e.kind) {
    case "num":
      return false;
    case "var":
      return e.name === name;
    case "not":
      return mentions(e.operand, name);
    default:
      return mentions(e.left, name) || mentions(e.right, name);
  }
}

function plottedNames(statements: Stmt[]): string[] {
  const order: string[] = [];
  let plot: string[] | undefined;
  const visit = (stmts: Stmt[]) => {
    for (const stmt of stmts) {
      if (stmt.kind === "plot") plot ??= stmt.names;
      if ((stmt.kind === "assign" || stmt.kind === "for") && !order.includes(stmt.name)) order.push(stmt.name);
      if (stmt.kind === "while" || stmt.kind === "for") visit(stmt.body);
      if (stmt.kind === "if") {
        visit(stmt.body);
        visit(stmt.orelse);
      }
    }
  };
  visit(statements);
  return plot ?? order.slice(0, 2);
}

// The plotted variables are the Black king's position. Each one also has a
// shadow copy, and every read uses the copy, so the king only moves when the
// value really changes.
const shadow = (name: string) => `${name}'`;

export function compile(source: string): Program {
  const statements = parse(source);
  const plotted = new Set(plottedNames(statements));
  const code: Draft[] = [];
  const vars: string[] = [];
  const temps: string[] = [];
  const freeTemps: string[] = [];
  const loopVars = new Set<string>();
  let plot: Extract<Stmt, { kind: "plot" }> | undefined;
  let line = 1;

  const label = (): Label => ({ pos: -1 });
  const mark = (l: Label) => {
    l.pos = code.length;
  };
  const readable = (reg: string) => (plotted.has(reg) ? shadow(reg) : reg);
  const jz = (reg: string, target: Label) => code.push({ op: "jz", reg: readable(reg), target, line });
  const jneg = (reg: string, target: Label) => code.push({ op: "jneg", reg: readable(reg), target, line });
  const jmp = (target: Label) => code.push({ op: "jmp", target, line });

  function once(op: "inc" | "dec", reg: string) {
    code.push({ op, reg, line });
    if (plotted.has(reg)) code.push({ op, reg: shadow(reg), line });
  }

  function add(reg: string, k: number) {
    if (Math.abs(k) > MAX_CONSTANT) throw new LangError(line, "numbers above 100,000 aren't supported");
    for (let i = 0; i < Math.abs(k); i++) once(k > 0 ? "inc" : "dec", reg);
    if (code.length > MAX_INSTRUCTIONS) throw new LangError(line, "the program is too big");
  }

  function alloc(): string {
    const free = freeTemps.pop();
    if (free) return free;
    const name = `_t${temps.length}`;
    temps.push(name);
    return name;
  }

  const release = (...regs: string[]) => freeTemps.push(...regs);

  function define(name: string) {
    if (!vars.includes(name)) vars.push(name);
  }

  function use(name: string, at: number) {
    if (!vars.includes(name)) throw new LangError(at, `${name} is used before it's given a value`);
  }

  function checkUses(e: Expr) {
    if (e.kind === "var") use(e.name, e.line);
    else if (e.kind === "not") checkUses(e.operand);
    else if (e.kind !== "num") {
      checkUses(e.left);
      checkUses(e.right);
    }
  }

  // Counts src down (or up) to zero, running `each` once per unit with the sign of src.
  function countDown(src: string, each: (sign: number) => void) {
    const top = label();
    const negative = label();
    const end = label();
    mark(top);
    jz(src, end);
    jneg(src, negative);
    once("dec", src);
    each(1);
    jmp(top);
    mark(negative);
    once("inc", src);
    each(-1);
    jmp(top);
    mark(end);
  }

  // Empties src, adding it k times into each target.
  const drain = (src: string, targets: [string, number][]) => countDown(src, (sign) => targets.forEach(([reg, k]) => add(reg, sign * k)));

  const clear = (reg: string) => drain(reg, []);

  // dst += k * src, leaving src as it was.
  function copyInto(src: string, dst: string, k: number) {
    const t = alloc();
    drain(src, [[dst, k], [t, 1]]);
    drain(t, [[src, 1]]);
    release(t);
  }

  // dst += k * e. The caller makes sure e doesn't read dst.
  function addInto(e: Expr, dst: string, k = 1) {
    const c = constValue(e);
    if (c !== undefined) return add(dst, c * k);
    if (e.kind === "var") return copyInto(readable(e.name), dst, k);
    if (e.kind === "arith" && (e.op === "+" || e.op === "-")) {
      addInto(e.left, dst, k);
      return addInto(e.right, dst, e.op === "+" ? k : -k);
    }
    if (e.kind === "arith" && e.op === "*") {
      const left = constValue(e.left);
      const right = constValue(e.right);
      if (right !== undefined) return addInto(e.left, dst, k * right);
      if (left !== undefined) return addInto(e.right, dst, k * left);
      const t = evaluate(e.left);
      const u = evaluate(e.right);
      countDown(t, (sign) => copyInto(u, dst, sign * k));
      clear(u);
      return release(t, u);
    }
    const t = evaluate(e);
    drain(t, [[dst, k]]);
    release(t);
  }

  // Returns a fresh temp holding the value of e.
  function evaluate(e: Expr): string {
    switch (e.kind) {
      case "arith":
        if ((e.op === "//" || e.op === "%") && constValue(e) === undefined) return divide(e.left, e.right, e.op, e.line);
        break;
      case "and":
      case "or": {
        const t = evaluate(e.left);
        const useRight = label();
        const end = label();
        if (e.kind === "and") {
          jz(t, end);
          clear(t);
        } else {
          jz(t, useRight);
          jmp(end);
          mark(useRight);
        }
        addInto(e.right, t);
        mark(end);
        return t;
      }
      case "compare":
      case "not": {
        const t = alloc();
        const yes = label();
        const no = label();
        branch(e, yes, no);
        mark(yes);
        add(t, 1);
        mark(no);
        return t;
      }
    }

    const t = alloc();
    addInto(e, t);
    return t;
  }

  // Rounds down like Python, so -7 // 2 is -4 and -7 % 2 is 1.
  function divide(left: Expr, right: Expr, op: "//" | "%", at: number): string {
    const c = constValue(right);
    if (c === undefined) throw new LangError(at, "can only divide by a fixed number, like n // 2");
    if (c === 0) throw new LangError(at, "can't divide by zero");
    if (c < 0) throw new LangError(at, "can only divide by a positive number");
    const u = evaluate(left);
    const t = alloc();
    const raise = label();
    const top = label();
    const end = label();
    const remainders = Array.from({ length: c }, label);
    const lift = label();
    jmp(lift);
    mark(raise);
    add(u, c);
    if (op === "//") add(t, -1);
    mark(lift);
    jneg(u, raise);
    mark(top);
    for (const remainder of remainders) {
      jz(u, remainder);
      once("dec", u);
    }
    if (op === "//") add(t, 1);
    jmp(top);
    remainders.forEach((remainder, i) => {
      mark(remainder);
      if (op === "%") add(t, i);
      jmp(end);
    });
    mark(end);
    release(u);
    return t;
  }

  function branch(e: Expr, yes: Label, no: Label) {
    if (e.kind === "not") return branch(e.operand, no, yes);
    if (e.kind === "and" || e.kind === "or") {
      const mid = label();
      if (e.kind === "and") branch(e.left, mid, no);
      else branch(e.left, yes, mid);
      mark(mid);
      return branch(e.right, yes, no);
    }
    if (e.kind !== "compare") {
      return branch({ kind: "compare", op: "!=", left: e, right: { kind: "num", value: 0, line: e.line }, line: e.line }, yes, no);
    }

    const left = constValue(e.left);
    const right = constValue(e.right);
    if (left !== undefined && right !== undefined) return jmp(applyCompare(e.op, left, right) ? yes : no);

    const target = (outcome: Outcome) => (OUTCOMES[e.op].includes(outcome) ? yes : no);

    if (right === 0 && e.left.kind === "var") {
      jz(e.left.name, target("eq"));
      jneg(e.left.name, target("lt"));
      return jmp(target("gt"));
    }

    // Compares left - right with zero.
    const t = alloc();
    const below = label();
    addInto(e.left, t);
    addInto(e.right, t, -1);
    jz(t, target("eq"));
    jneg(t, below);
    clear(t);
    jmp(target("gt"));
    mark(below);
    clear(t);
    jmp(target("lt"));
    release(t);
  }

  function assign(name: string, op: "=" | "+=" | "-=", value: Expr) {
    if (loopVars.has(name)) throw new LangError(line, `can't change ${name} inside its own for loop`);
    checkUses(value);
    if (op !== "=") use(name, line);

    const k = op === "-=" ? -1 : 1;
    if (mentions(value, name)) {
      const t = evaluate(value);
      if (op === "=") clear(name);
      drain(t, [[name, k]]);
      return release(t);
    }
    if (op === "=") clear(name);
    define(name);
    addInto(value, name, k);
  }

  function block(stmts: Stmt[]) {
    for (const stmt of stmts) statement(stmt);
  }

  function statement(stmt: Stmt) {
    line = stmt.line;
    switch (stmt.kind) {
      case "assign":
        return assign(stmt.name, stmt.op, stmt.value);
      case "while": {
        const top = label();
        const body = label();
        const end = label();
        checkUses(stmt.cond);
        mark(top);
        branch(stmt.cond, body, end);
        mark(body);
        block(stmt.body);
        line = stmt.line;
        jmp(top);
        return mark(end);
      }
      case "if": {
        const body = label();
        const orelse = label();
        const end = label();
        checkUses(stmt.cond);
        branch(stmt.cond, body, orelse);
        mark(body);
        block(stmt.body);
        line = stmt.line;
        jmp(end);
        mark(orelse);
        block(stmt.orelse);
        return mark(end);
      }
      case "for": {
        if (loopVars.has(stmt.name)) throw new LangError(line, `${stmt.name} is already used by an outer for loop`);
        checkUses(stmt.count);
        const count = evaluate(stmt.count);
        clear(stmt.name);
        define(stmt.name);
        const top = label();
        const skip = label();
        const end = label();
        jneg(count, skip);
        mark(top);
        jz(count, end);
        once("dec", count);
        loopVars.add(stmt.name);
        block(stmt.body);
        loopVars.delete(stmt.name);
        line = stmt.line;
        jz(count, end);
        add(stmt.name, 1);
        jmp(top);
        mark(skip);
        clear(count);
        mark(end);
        return release(count);
      }
      case "plot":
        if (plot) throw new LangError(line, `plot can only be used once (it's already on line ${plot.line})`);
        plot = stmt;
        return;
      case "pass":
        return;
    }
  }

  block(statements);
  line = code.reduce((max, instr) => Math.max(max, instr.line), line);
  code.push({ op: "halt", line });

  for (const name of plot?.names ?? []) {
    if (!vars.includes(name)) throw new LangError(plot!.line, `${name} is never given a value, so it can't be plotted`);
  }

  const instrs: Instr[] = code.map((draft) => ("target" in draft ? { ...draft, target: draft.target.pos } : draft));
  temps.push(...[...plotted].map(shadow));
  return { instrs, vars, temps, plot: [...plotted] };
}
