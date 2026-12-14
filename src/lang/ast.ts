export type ArithOp = "+" | "-" | "*" | "//" | "%";
export type CompareOp = "==" | "!=" | "<" | "<=" | ">" | ">=";

export type Expr =
  | { kind: "num"; value: number; line: number }
  | { kind: "var"; name: string; line: number }
  | { kind: "arith"; op: ArithOp; left: Expr; right: Expr; line: number }
  | { kind: "compare"; op: CompareOp; left: Expr; right: Expr; line: number }
  | { kind: "and" | "or"; left: Expr; right: Expr; line: number }
  | { kind: "not"; operand: Expr; line: number };

export type Stmt =
  | { kind: "assign"; name: string; op: "=" | "+=" | "-="; value: Expr; line: number }
  | { kind: "while"; cond: Expr; body: Stmt[]; line: number }
  | { kind: "if"; cond: Expr; body: Stmt[]; orelse: Stmt[]; line: number }
  | { kind: "for"; name: string; count: Expr; body: Stmt[]; line: number }
  | { kind: "plot"; names: string[]; line: number }
  | { kind: "pass"; line: number }
  // checkmate() or stalemate(): ends the program with that result.
  | { kind: "end"; stalemate: boolean; line: number };

// Adding 0 turns -0 into 0.
export function applyArith(op: ArithOp, a: number, b: number): number {
  return arith(op, a, b) + 0;
}

function arith(op: ArithOp, a: number, b: number): number {
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return a - b;
    case "*":
      return a * b;
    case "//":
      return Math.floor(a / b);
    case "%":
      return a - b * Math.floor(a / b);
  }
}

export function applyCompare(op: CompareOp, a: number, b: number): boolean {
  switch (op) {
    case "==":
      return a === b;
    case "!=":
      return a !== b;
    case "<":
      return a < b;
    case "<=":
      return a <= b;
    case ">":
      return a > b;
    case ">=":
      return a >= b;
  }
}
