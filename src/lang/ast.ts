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
  | { kind: "pass"; line: number };

export function applyArith(op: ArithOp, a: number, b: number): number {
  switch (op) {
    case "+":
      return a + b;
    case "-":
      return Math.max(a - b, 0);
    case "*":
      return a * b;
    case "//":
      return Math.floor(a / b);
    case "%":
      return a % b;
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
