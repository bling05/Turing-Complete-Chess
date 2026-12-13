import { applyArith, applyCompare, type Expr, type Stmt } from "./ast";
import { parse } from "./parser";

// Runs a program straight from its syntax tree, with no counter machine involved.
// Tests use it as ground truth for the compiler.
export function interpret(source: string, maxSteps = 1_000_000): Record<string, number> {
  const vars: Record<string, number> = {};
  let steps = 0;

  function value(e: Expr): number {
    switch (e.kind) {
      case "num":
        return e.value;
      case "var":
        return vars[e.name];
      case "arith":
        return applyArith(e.op, value(e.left), value(e.right));
      case "compare":
        return applyCompare(e.op, value(e.left), value(e.right)) ? 1 : 0;
      case "and": {
        const left = value(e.left);
        return left === 0 ? left : value(e.right);
      }
      case "or": {
        const left = value(e.left);
        return left !== 0 ? left : value(e.right);
      }
      case "not":
        return value(e.operand) === 0 ? 1 : 0;
    }
  }

  function run(stmts: Stmt[]) {
    for (const stmt of stmts) {
      if (++steps > maxSteps) throw new Error("step limit reached");
      switch (stmt.kind) {
        case "assign": {
          const v = value(stmt.value);
          if (stmt.op === "=") vars[stmt.name] = v;
          else if (stmt.op === "+=") vars[stmt.name] += v;
          else vars[stmt.name] = Math.max(vars[stmt.name] - v, 0);
          break;
        }
        case "while":
          while (value(stmt.cond) !== 0) run(stmt.body);
          break;
        case "if":
          run(value(stmt.cond) !== 0 ? stmt.body : stmt.orelse);
          break;
        case "for": {
          const count = value(stmt.count);
          vars[stmt.name] = 0;
          for (let i = 0; i < count; i++) {
            vars[stmt.name] = i;
            run(stmt.body);
          }
          break;
        }
      }
    }
  }

  run(parse(source));
  return vars;
}
