import type { CompareOp, Expr, Stmt, Target } from "./ast";
import { LangError, tokenize, type Token } from "./lexer";

const KEYWORDS = new Set(["and", "or", "not", "if", "elif", "else", "while", "for", "in", "range", "plot", "pass", "checkmate", "stalemate", "len", "True", "False"]);
const UNSUPPORTED: Record<string, string> = {
  print: "print isn't needed: the variables panel shows every value as it changes",
  def: "functions aren't supported",
  return: "functions aren't supported",
  break: "break isn't supported yet",
  continue: "continue isn't supported yet",
  import: "imports aren't supported",
};
const COMPARE_OPS = ["==", "!=", "<", "<=", ">", ">="];

export function parse(source: string): Stmt[] {
  const tokens = tokenize(source);
  let pos = 0;

  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const isOp = (value: string) => peek().kind === "op" && (peek() as { value: string }).value === value;
  const isName = (value: string) => peek().kind === "name" && (peek() as { value: string }).value === value;

  function describe(token: Token) {
    if ("value" in token) return `"${token.value}"`;
    return token.kind === "indent" || token.kind === "dedent" ? "a change in indentation" : "the end of the line";
  }

  function fail(message: string, token = peek()): never {
    throw new LangError(token.line, message);
  }

  function expectOp(value: string) {
    if (!isOp(value)) fail(`expected "${value}" but found ${describe(peek())}`);
    next();
  }

  function expectName(what = "a variable name"): string {
    const token = peek();
    if (token.kind !== "name") fail(`expected ${what} but found ${describe(token)}`);
    if (KEYWORDS.has(token.value)) fail(`"${token.value}" is a reserved word and can't be used as a variable name`);
    next();
    return token.value;
  }

  function endOfLine() {
    if (peek().kind !== "newline") fail(`unexpected ${describe(peek())}`);
    next();
  }

  function block(): Stmt[] {
    expectOp(":");
    if (peek().kind !== "newline") {
      const stmt = simpleStatement();
      endOfLine();
      return [stmt];
    }
    next();
    if (peek().kind !== "indent") fail("expected an indented block on the next line");
    next();
    const body: Stmt[] = [];
    while (peek().kind !== "dedent") body.push(statement());
    next();
    return body;
  }

  function statement(): Stmt {
    const token = peek();
    if (token.kind === "indent") fail("unexpected indentation");
    if (token.kind !== "name") fail(`unexpected ${describe(token)}`);
    const line = token.line;

    switch (token.value) {
      case "while": {
        next();
        const cond = expression();
        return { kind: "while", cond, body: block(), line };
      }
      case "if":
        return ifStatement();
      case "for": {
        next();
        const name = expectName();
        if (!isName("in")) fail('expected "in"');
        next();
        if (!isName("range")) fail("for loops only support range(...), like: for i in range(10):");
        next();
        expectOp("(");
        const count = expression();
        if (isOp(",")) fail("range only supports one number, like range(10)");
        expectOp(")");
        return { kind: "for", name, count, body: block(), line };
      }
      case "elif":
      case "else":
        fail(`"${token.value}" needs an "if" directly above it`);
    }

    const stmt = simpleStatement();
    endOfLine();
    return stmt;
  }

  function ifStatement(): Stmt {
    const line = next().line;
    const cond = expression();
    const body = block();
    let orelse: Stmt[] = [];
    if (isName("elif")) {
      orelse = [ifStatement()];
    } else if (isName("else")) {
      next();
      orelse = block();
    }
    return { kind: "if", cond, body, orelse, line };
  }

  function simpleStatement(): Stmt {
    const token = peek();
    if (token.kind !== "name") fail(`unexpected ${describe(token)}`);
    const line = token.line;

    if (UNSUPPORTED[token.value]) fail(UNSUPPORTED[token.value]);
    if (token.value === "pass") {
      next();
      return { kind: "pass", line };
    }
    if (token.value === "checkmate" || token.value === "stalemate") {
      next();
      expectOp("(");
      expectOp(")");
      return { kind: "end", stalemate: token.value === "stalemate", line };
    }
    if (token.value === "plot") {
      next();
      expectOp("(");
      const names = [expectName()];
      if (isOp(",")) {
        next();
        names.push(expectName());
      }
      expectOp(")");
      return { kind: "plot", names, line };
    }

    const first = target();
    if (isOp(",")) {
      const targets = [first];
      while (isOp(",")) {
        next();
        targets.push(target());
      }
      expectOp("=");
      const values = [expression()];
      while (isOp(",")) {
        next();
        values.push(expression());
      }
      if (values.length !== targets.length) fail(`${targets.length} names on the left but ${values.length} values on the right`, tokens[pos - 1]);
      return { kind: "multi", targets, values, line };
    }
    const { name, index } = first;
    const opToken = peek();
    if (opToken.kind === "op" && ["=", "+=", "-="].includes(opToken.value)) {
      next();
      const op = opToken.value as "=" | "+=" | "-=";
      if (isOp("[")) {
        if (op !== "=" || index) fail("a list can only be given to a plain name, like a = [1, 2, 3]");
        return listAssignment(name, line);
      }
      if (index) return { kind: "setitem", name, index, op, value: expression(), line };
      return { kind: "assign", name, op, value: expression(), line };
    }
    if (opToken.kind === "op" && opToken.value === "(") fail(`"${name}" isn't something this language can call`);
    return fail(`expected "=", "+=" or "-=" after ${name}`);
  }

  function target(): Target {
    const name = expectName();
    if (!isOp("[")) return { name };
    next();
    const index = expression();
    expectOp("]");
    return { name, index };
  }

  function listAssignment(name: string, line: number): Stmt {
    next();
    const items: Expr[] = [];
    while (!isOp("]")) {
      items.push(expression());
      if (!isOp(",")) break;
      next();
    }
    expectOp("]");
    if (!isOp("*")) return { kind: "array", name, items, line };
    next();
    if (items.length !== 1) fail("only a list of one item can be repeated, like [0] * 8");
    return { kind: "array", name, items, repeat: expression(), line };
  }

  function expression(): Expr {
    let left = andExpr();
    while (isName("or")) {
      const line = next().line;
      left = { kind: "or", left, right: andExpr(), line };
    }
    return left;
  }

  function andExpr(): Expr {
    let left = notExpr();
    while (isName("and")) {
      const line = next().line;
      left = { kind: "and", left, right: notExpr(), line };
    }
    return left;
  }

  function notExpr(): Expr {
    if (isName("not")) {
      const line = next().line;
      return { kind: "not", operand: notExpr(), line };
    }
    return comparison();
  }

  function comparison(): Expr {
    const left = sum();
    const token = peek();
    if (token.kind !== "op" || !COMPARE_OPS.includes(token.value)) return left;
    next();
    const right = sum();
    const after = peek();
    if (after.kind === "op" && COMPARE_OPS.includes(after.value)) {
      fail("chained comparisons like a < b < c aren't supported; use a < b and b < c");
    }
    return { kind: "compare", op: token.value as CompareOp, left, right, line: token.line };
  }

  function sum(): Expr {
    let left = product();
    while (isOp("+") || isOp("-")) {
      const token = next() as { value: "+" | "-"; line: number };
      left = { kind: "arith", op: token.value, left, right: product(), line: token.line };
    }
    return left;
  }

  function product(): Expr {
    let left = atom();
    while (isOp("*") || isOp("//") || isOp("/") || isOp("%")) {
      const token = next() as { value: string; line: number };
      const op = token.value === "/" ? "//" : (token.value as "*" | "//" | "%");
      left = { kind: "arith", op, left, right: atom(), line: token.line };
    }
    return left;
  }

  function atom(): Expr {
    const token = peek();
    const line = token.line;
    if (token.kind === "number") {
      next();
      return { kind: "num", value: token.value, line };
    }
    if (isOp("(")) {
      next();
      const inner = expression();
      expectOp(")");
      return inner;
    }
    if (isOp("-")) {
      next();
      return { kind: "arith", op: "-", left: { kind: "num", value: 0, line }, right: atom(), line };
    }
    if (token.kind === "name" && (token.value === "True" || token.value === "False")) {
      next();
      return { kind: "num", value: token.value === "True" ? 1 : 0, line };
    }
    if (isName("len")) {
      next();
      expectOp("(");
      const name = expectName("an array name");
      expectOp(")");
      return { kind: "len", name, line };
    }
    if (isOp("[")) fail("a list can only be given to a plain name, like a = [1, 2, 3]");
    if (token.kind === "name" && !KEYWORDS.has(token.value)) {
      next();
      if (isOp("(")) fail(`"${token.value}" isn't something this language can call`);
      if (isOp("[")) {
        next();
        const index = expression();
        expectOp("]");
        return { kind: "index", name: token.value, index, line };
      }
      return { kind: "var", name: token.value, line };
    }
    return fail(`expected a number or variable but found ${describe(token)}`);
  }

  const program: Stmt[] = [];
  while (peek().kind !== "eof") program.push(statement());
  return program;
}
