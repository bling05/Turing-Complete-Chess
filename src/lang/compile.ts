import { applyArith, applyCompare, type CompareOp, type Expr, type Stmt, type Target } from "./ast";
import { LangError } from "./lexer";
import { slot, type ArrayInfo, type Instr, type Operation, type Program } from "./machine";
import { parse } from "./parser";

type Label = { pos: number };
type Draft = (
  | { op: "inc" | "dec"; reg: string }
  | { op: "jz" | "jneg"; reg: string; target: Label }
  | { op: "jmp"; target: Label }
  | { op: "halt"; stalemate?: boolean; error?: string }
) & { line: number; operation?: number };
type Outcome = "lt" | "eq" | "gt";

const MAX_CONSTANT = 100_000;
const MAX_INSTRUCTIONS = 200_000;
const MAX_SLOTS = 64;

const OUTCOMES: Record<CompareOp, Outcome[]> = {
  "==": ["eq"],
  "!=": ["lt", "gt"],
  "<": ["lt"],
  "<=": ["lt", "eq"],
  ">": ["gt"],
  ">=": ["gt", "eq"],
};

function constValue(e: Expr, sizes: Map<string, number>): number | undefined {
  if (e.kind === "num") return e.value;
  if (e.kind === "len") return sizes.get(e.name);
  if (e.kind !== "arith") return undefined;
  const a = constValue(e.left, sizes);
  const b = constValue(e.right, sizes);
  if (a === undefined || b === undefined) return undefined;
  if ((e.op === "//" || e.op === "%") && b === 0) throw new LangError(e.line, "can't divide by zero");
  return applyArith(e.op, a, b);
}

function mentions(e: Expr, name: string): boolean {
  switch (e.kind) {
    case "num":
    case "len":
      return false;
    case "var":
      return e.name === name;
    case "index":
      return e.name === name || mentions(e.index, name);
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

// Every array's size, from where it's first given a list. Sizes are known
// before compiling so len(a) is a plain number everywhere.
function arraySizes(statements: Stmt[]): Map<string, number> {
  const sizes = new Map<string, number>();
  const visit = (stmts: Stmt[]) => {
    for (const stmt of stmts) {
      if (stmt.kind === "array") {
        const copies = stmt.repeat ? constValue(stmt.repeat, sizes) : 1;
        if (copies === undefined) throw new LangError(stmt.line, "the number of copies must be a fixed number, like [0] * 8");
        const size = stmt.items.length * copies;
        if (size < 1) throw new LangError(stmt.line, "an array needs at least one item");
        if (size > MAX_SLOTS) throw new LangError(stmt.line, `arrays can have at most ${MAX_SLOTS} items`);
        const known = sizes.get(stmt.name);
        if (known !== undefined && known !== size) throw new LangError(stmt.line, `${stmt.name} already has ${known} items, and arrays can't change size`);
        sizes.set(stmt.name, size);
      }
      if (stmt.kind === "while" || stmt.kind === "for") visit(stmt.body);
      if (stmt.kind === "if") {
        visit(stmt.body);
        visit(stmt.orelse);
      }
    }
  };
  visit(statements);
  return sizes;
}

// The plotted variables are the Black king's position. Each one also has a
// shadow copy, and every read uses the copy, so the king only moves when the
// value really changes.
const shadow = (name: string) => `${name}'`;

// Helper registers show without their underscore.
export const displayName = (reg: string) => reg.replace(/^_/, "");

function exprText(e: Expr): string {
  switch (e.kind) {
    case "num":
      return String(e.value);
    case "var":
      return e.name;
    case "index":
      return `${e.name}[${exprText(e.index)}]`;
    case "len":
      return `len(${e.name})`;
    case "not":
      return `not ${exprText(e.operand)}`;
    default: {
      const side = (x: Expr) => (x.kind === "num" || x.kind === "var" ? exprText(x) : `(${exprText(x)})`);
      return `${side(e.left)} ${e.kind === "arith" || e.kind === "compare" ? e.op : e.kind} ${side(e.right)}`;
    }
  }
}

type CompileOptions = {
  // Give each plotted variable a copy that reads use, so the king only moves on real changes.
  shadows?: boolean;
  // Values stop at 0, as the machine view's registers can't go below it.
  unsigned?: boolean;
};

export function compile(source: string, { shadows = true, unsigned = false }: CompileOptions = {}): Program {
  const statements = parse(source);
  const sizes = arraySizes(statements);
  const constant = (e: Expr) => constValue(e, sizes);
  const plotNames = plottedNames(statements);
  const plotted = new Set(shadows ? plotNames : []);
  const code: Draft[] = [];
  const operations: Operation[] = [];
  const opStack: number[] = [];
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
  const emit = (draft: Draft) => code.push({ ...draft, operation: opStack.at(-1) });
  const jz = (reg: string, target: Label) => emit({ op: "jz", reg: readable(reg), target, line });
  const jneg = (reg: string, target: Label) => emit({ op: "jneg", reg: readable(reg), target, line });
  const jmp = (target: Label) => emit({ op: "jmp", target, line });

  // Labels the code `body` emits, for the machine view.
  function operation<T>(label: string, body: () => T): T {
    operations.push({ label, regs: [], parent: opStack.at(-1) });
    opStack.push(operations.length - 1);
    try {
      return body();
    } finally {
      opStack.pop();
    }
  }

  function once(op: "inc" | "dec", reg: string) {
    emit({ op, reg, line });
    if (plotted.has(reg)) emit({ op, reg: shadow(reg), line });
  }

  function add(reg: string, k: number) {
    if (Math.abs(k) > MAX_CONSTANT) throw new LangError(line, "numbers above 100,000 aren't supported");
    if (k === 0) return;
    const name = displayName(reg);
    const steps = () => {
      for (let i = 0; i < Math.abs(k); i++) once(k > 0 ? "inc" : "dec", reg);
    };
    // Inside a bigger operation, adding a constant is just part of it.
    if (opStack.length) steps();
    else operation(k > 0 ? `add ${k} to ${name}` : `take ${-k} from ${name}`, steps);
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

  // Arrays that have been given a list so far, in the order they were.
  const arrays: ArrayInfo[] = [];
  const isArray = (name: string) => arrays.some((a) => a.name === name);

  function checkUses(e: Expr) {
    if (e.kind === "var") {
      if (isArray(e.name)) throw new LangError(e.line, `${e.name} is an array, so pick one item, like ${e.name}[0]`);
      use(e.name, e.line);
    } else if (e.kind === "index" || e.kind === "len") {
      if (!sizes.has(e.name)) throw new LangError(e.line, `${e.name} isn't an array`);
      if (!isArray(e.name)) throw new LangError(e.line, `${e.name} is used before it's given a list`);
      if (e.kind === "index") checkUses(e.index);
    } else if (e.kind === "not") checkUses(e.operand);
    else if (e.kind !== "num") {
      checkUses(e.left);
      checkUses(e.right);
    }
  }

  // Counts src down (or up) to zero, running `each` once per unit with the sign of src.
  function countDown(src: string, each: (sign: number) => void) {
    if (unsigned) {
      const top = label();
      const end = label();
      mark(top);
      jz(src, end);
      once("dec", src);
      each(1);
      jmp(top);
      return mark(end);
    }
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

  const clear = (reg: string) => operation(`clear ${displayName(reg)}`, () => drain(reg, []));

  const moveInto = (src: string, dst: string, k: number) =>
    operation(`${k < 0 ? "take" : "move"} ${displayName(src)} ${k < 0 ? "from" : "into"} ${displayName(dst)}`, () => drain(src, [[dst, k]]));

  // dst += k * src, leaving src as it was.
  function copyInto(src: string, dst: string, k: number) {
    const times = Math.abs(k) === 1 ? "" : `${Math.abs(k)} × `;
    operation(`${k < 0 ? "take" : "add"} ${times}${displayName(src)} ${k < 0 ? "from" : "into"} ${displayName(dst)}`, () => {
      const t = alloc();
      drain(src, [[dst, k], [t, 1]]);
      drain(t, [[src, 1]]);
      release(t);
    });
  }

  // Runs `each` with the register of the item `index` picks. A changing index
  // is counted down one item at a time, so item k costs k + 1 zero tests.
  function pick(name: string, index: Expr, each: (reg: string) => void) {
    const size = sizes.get(name)!;
    const c = constant(index);
    if (c !== undefined) {
      const k = c < 0 ? c + size : c;
      if (k < 0 || k >= size) throw new LangError(line, `${name}[${c}] is out of range: ${name} has ${size} items`);
      return each(slot(name, k));
    }
    const text = `${name}[${exprText(index)}]`;
    operation(`find ${text}`, () => {
      const t = evaluate(index);
      const outside = label();
      const end = label();
      const items = Array.from({ length: size }, label);
      if (!unsigned) jneg(t, outside);
      for (const item of items) {
        jz(t, item);
        once("dec", t);
      }
      mark(outside);
      emit({ op: "halt", stalemate: true, error: `${text} is out of range on line ${line}`, line });
      items.forEach((item, k) => {
        mark(item);
        each(slot(name, k));
        jmp(end);
      });
      mark(end);
      release(t);
    });
  }

  // dst += k * e. The caller makes sure e doesn't read dst.
  function addInto(e: Expr, dst: string, k = 1) {
    const c = constant(e);
    if (c !== undefined) return add(dst, c * k);
    if (e.kind === "var") return copyInto(readable(e.name), dst, k);
    if (e.kind === "index") return pick(e.name, e.index, (reg) => copyInto(reg, dst, k));
    if (e.kind === "arith" && (e.op === "+" || (e.op === "-" && !unsigned))) {
      addInto(e.left, dst, k);
      return addInto(e.right, dst, e.op === "+" ? k : -k);
    }
    if (e.kind === "arith" && e.op === "*") {
      const left = constant(e.left);
      const right = constant(e.right);
      if (right !== undefined) return addInto(e.left, dst, k * right);
      if (left !== undefined) return addInto(e.right, dst, k * left);
      return operation(`multiply ${exprText(e.left)} by ${exprText(e.right)}`, () => {
        const t = evaluate(e.left);
        const u = evaluate(e.right);
        countDown(t, (sign) => copyInto(u, dst, sign * k));
        clear(u);
        release(t, u);
      });
    }
    const t = evaluate(e);
    moveInto(t, dst, k);
    release(t);
  }

  // Returns a fresh temp holding the value of e.
  function evaluate(e: Expr): string {
    switch (e.kind) {
      case "arith":
        if ((e.op === "//" || e.op === "%") && constant(e) === undefined) return divide(e.left, e.right, e.op, e.line);
        if (e.op === "-" && unsigned && constant(e) === undefined) {
          const t = evaluate(e.left);
          subtract(t, e.right);
          return t;
        }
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
  // t -= e, stopping at 0.
  function subtract(t: string, e: Expr) {
    const c = constant(e);
    if (c !== undefined) return add(t, -c);
    operation(`take ${exprText(e)} from ${displayName(t)}`, () => {
      const u = evaluate(e);
      const top = label();
      const end = label();
      mark(top);
      jz(u, end);
      once("dec", u);
      once("dec", t);
      jmp(top);
      mark(end);
      release(u);
    });
  }

  function divide(left: Expr, right: Expr, op: "//" | "%", at: number): string {
    const c = constant(right);
    if (c === undefined) throw new LangError(at, "can only divide by a fixed number, like n // 2");
    if (c === 0) throw new LangError(at, "can't divide by zero");
    if (c < 0) throw new LangError(at, "can only divide by a positive number");
    return operation(op === "//" ? `divide ${exprText(left)} by ${c}` : `${exprText(left)} mod ${c}`, () => divideBy(left, c, op));
  }

  function divideBy(left: Expr, c: number, op: "//" | "%"): string {
    const u = evaluate(left);
    const t = alloc();
    const raise = label();
    const top = label();
    const end = label();
    const remainders = Array.from({ length: c }, label);
    if (!unsigned) {
      const lift = label();
      jmp(lift);
      mark(raise);
      add(u, c);
      if (op === "//") add(t, -1);
      mark(lift);
      jneg(u, raise);
    }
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

    const left = constant(e.left);
    const right = constant(e.right);
    if (left !== undefined && right !== undefined) return jmp(applyCompare(e.op, left, right) ? yes : no);

    const target = (outcome: Outcome) => (OUTCOMES[e.op].includes(outcome) ? yes : no);

    if (right === 0 && e.left.kind === "var") {
      const name = e.left.name;
      return operation(`test ${name}`, () => {
        jz(name, target("eq"));
        if (!unsigned) jneg(name, target("lt"));
        jmp(target("gt"));
      });
    }
    operation(`compare ${exprText(e.left)} with ${exprText(e.right)}`, () => (unsigned ? compareUnsigned(e.left, e.right, right, target) : compareSigned(e.left, e.right, target)));
  }

  // Counts both sides down together until one runs out.
  function compareUnsigned(leftExpr: Expr, rightExpr: Expr, right: number | undefined, target: (outcome: Outcome) => Label) {
    const t = evaluate(leftExpr);
    if (right !== undefined) {
      for (let i = 0; i < right; i++) {
        jz(t, target("lt"));
        once("dec", t);
      }
      jz(t, target("eq"));
      clear(t);
      jmp(target("gt"));
      return release(t);
    }
    const u = evaluate(rightExpr);
    const top = label();
    const leftDone = label();
    const rightDone = label();
    mark(top);
    jz(t, leftDone);
    jz(u, rightDone);
    once("dec", t);
    once("dec", u);
    jmp(top);
    mark(leftDone);
    jz(u, target("eq"));
    clear(u);
    jmp(target("lt"));
    mark(rightDone);
    clear(t);
    jmp(target("gt"));
    release(t, u);
  }

  // Compares left - right with zero.
  function compareSigned(leftExpr: Expr, rightExpr: Expr, target: (outcome: Outcome) => Label) {
    const t = alloc();
    const below = label();
    addInto(leftExpr, t);
    addInto(rightExpr, t, -1);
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
    if (isArray(name)) throw new LangError(line, `${name} is an array: change one item, like ${name}[0] = 1, or give it a whole list`);
    checkUses(value);
    if (op !== "=") use(name, line);

    if (op === "-=" && unsigned) return subtract(name, value);
    const k = op === "-=" ? -1 : 1;
    if (mentions(value, name)) {
      const t = evaluate(value);
      if (op === "=") clear(name);
      moveInto(t, name, k);
      return release(t);
    }
    if (op === "=") clear(name);
    define(name);
    addInto(value, name, k);
  }

  function declareArray(name: string, items: Expr[], copies: number) {
    if (vars.includes(name)) throw new LangError(line, `${name} is already a plain variable, so it can't become an array`);
    items.forEach(checkUses);
    const size = sizes.get(name)!;
    const regs = Array.from({ length: size }, (_, k) => slot(name, k));
    if (!isArray(name)) arrays.push({ name, size });
    regs.forEach(define);
    if (copies > 1 && constant(items[0]) === undefined) {
      const t = evaluate(items[0]);
      regs.forEach((reg, k) => {
        clear(reg);
        if (k < size - 1) copyInto(t, reg, 1);
        else moveInto(t, reg, 1);
      });
      return release(t);
    }
    const values = regs.map((_, k) => items[k % items.length]);
    if (values.some((v) => mentions(v, name))) {
      const temps = values.map(evaluate);
      regs.forEach((reg, k) => {
        clear(reg);
        moveInto(temps[k], reg, 1);
      });
      return release(...temps);
    }
    regs.forEach((reg, k) => {
      clear(reg);
      addInto(values[k], reg);
    });
  }

  function setItem(name: string, index: Expr, op: "=" | "+=" | "-=", value: Expr) {
    if (!sizes.has(name)) throw new LangError(line, `${name} isn't an array`);
    if (!isArray(name)) throw new LangError(line, `${name} is used before it's given a list`);
    checkUses(value);
    checkUses(index);
    const k = op === "-=" ? -1 : 1;
    const c = constant(value);
    if (c !== undefined) {
      return pick(name, index, (reg) => {
        if (op === "=") clear(reg);
        add(reg, k * c);
      });
    }
    const t = evaluate(value);
    pick(name, index, (reg) => {
      if (op === "=") clear(reg);
      moveInto(t, reg, k);
    });
    release(t);
  }

  // x, y = y, x: works out every value, then stores them left to right.
  function assignMany(targets: Target[], values: Expr[]) {
    values.forEach(checkUses);
    const temps = values.map(evaluate);
    targets.forEach((target, i) => {
      if (target.index) {
        if (!sizes.has(target.name)) throw new LangError(line, `${target.name} isn't an array`);
        checkUses(target.index);
        return pick(target.name, target.index, (reg) => {
          clear(reg);
          moveInto(temps[i], reg, 1);
        });
      }
      if (loopVars.has(target.name)) throw new LangError(line, `can't change ${target.name} inside its own for loop`);
      if (isArray(target.name)) throw new LangError(line, `${target.name} is an array: change one item, like ${target.name}[0] = 1`);
      clear(target.name);
      define(target.name);
      moveInto(temps[i], target.name, 1);
    });
    release(...temps);
  }

  function block(stmts: Stmt[]) {
    for (const stmt of stmts) statement(stmt);
  }

  function statement(stmt: Stmt) {
    line = stmt.line;
    switch (stmt.kind) {
      case "assign":
        return assign(stmt.name, stmt.op, stmt.value);
      case "setitem":
        return setItem(stmt.name, stmt.index, stmt.op, stmt.value);
      case "array":
        return declareArray(stmt.name, stmt.items, stmt.repeat ? constant(stmt.repeat)! : 1);
      case "multi":
        return assignMany(stmt.targets, stmt.values);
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
        if (!unsigned) jneg(count, skip);
        mark(top);
        operation(`count down ${displayName(count)}`, () => {
          jz(count, end);
          once("dec", count);
        });
        loopVars.add(stmt.name);
        block(stmt.body);
        loopVars.delete(stmt.name);
        line = stmt.line;
        jz(count, end);
        add(stmt.name, 1);
        jmp(top);
        if (!unsigned) {
          mark(skip);
          clear(count);
        }
        mark(end);
        return release(count);
      }
      case "plot":
        if (plot) throw new LangError(line, `plot can only be used once (it's already on line ${plot.line})`);
        plot = stmt;
        return;
      case "end":
        return emit({ op: "halt", stalemate: stmt.stalemate || undefined, line });
      case "pass":
        return;
    }
  }

  block(statements);
  line = code.reduce((max, instr) => Math.max(max, instr.line), line);
  code.push({ op: "halt", line });

  for (const name of plot?.names ?? []) {
    if (sizes.has(name)) throw new LangError(plot!.line, `${name} is an array, and only plain variables can be plotted`);
    if (!vars.includes(name)) throw new LangError(plot!.line, `${name} is never given a value, so it can't be plotted`);
  }

  const instrs: Instr[] = code.map((draft) => ("target" in draft ? { ...draft, target: draft.target.pos } : draft) as Instr);
  for (const instr of instrs) {
    for (let op = instr.operation; op !== undefined; op = operations[op].parent) {
      if ("reg" in instr && !operations[op].regs.includes(instr.reg)) operations[op].regs.push(instr.reg);
    }
  }
  temps.push(...[...plotted].map(shadow));
  return { instrs, vars, arrays, temps, plot: plotNames, plotLine: plot?.line, operations, unsigned };
}
