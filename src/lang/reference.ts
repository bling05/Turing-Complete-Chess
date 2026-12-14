import { applyArith, applyCompare, type Expr, type Stmt, type Target } from "./ast";
import { parse } from "./parser";

// Runs a program straight from its syntax tree, with no counter machine involved.
// Tests use it as ground truth for the compiler. Array items come out as
// a[0], a[1] and so on, like the compiled registers. An index out of range
// throws, where the compiled program stops in stalemate.
export function interpret(source: string, maxSteps = 1_000_000): Record<string, number> {
  const vars: Record<string, number> = {};
  const arrays: Record<string, number[]> = {};
  let steps = 0;

  function item(name: string, index: Expr): [number[], number] {
    const list = arrays[name];
    let i = value(index);
    if (i < 0) i += list.length;
    if (i < 0 || i >= list.length) throw new RangeError(`${name} index out of range`);
    return [list, i];
  }

  function store(target: Target, v: number) {
    if (!target.index) return (vars[target.name] = v);
    const [list, i] = item(target.name, target.index);
    list[i] = v;
  }

  function value(e: Expr): number {
    switch (e.kind) {
      case "num":
        return e.value;
      case "var":
        return vars[e.name];
      case "index": {
        const [list, i] = item(e.name, e.index);
        return list[i];
      }
      case "len":
        return arrays[e.name].length;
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

  function run(stmts: Stmt[]): boolean {
    for (const stmt of stmts) {
      if (++steps > maxSteps) throw new Error("step limit reached");
      switch (stmt.kind) {
        case "assign": {
          const v = value(stmt.value);
          if (stmt.op === "=") vars[stmt.name] = v;
          else if (stmt.op === "+=") vars[stmt.name] += v;
          else vars[stmt.name] -= v;
          break;
        }
        case "setitem": {
          const v = value(stmt.value);
          const [list, i] = item(stmt.name, stmt.index);
          list[i] = stmt.op === "=" ? v : stmt.op === "+=" ? list[i] + v : list[i] - v;
          break;
        }
        case "array": {
          const items = stmt.items.map(value);
          const copies = stmt.repeat ? value(stmt.repeat) : 1;
          arrays[stmt.name] = Array.from({ length: copies }, () => items).flat();
          break;
        }
        case "multi": {
          const values = stmt.values.map(value);
          stmt.targets.forEach((target, i) => store(target, values[i]));
          break;
        }
        case "while":
          while (value(stmt.cond) !== 0) if (run(stmt.body)) return true;
          break;
        case "if":
          if (run(value(stmt.cond) !== 0 ? stmt.body : stmt.orelse)) return true;
          break;
        case "end":
          return true;
        case "for": {
          const count = value(stmt.count);
          vars[stmt.name] = 0;
          for (let i = 0; i < count; i++) {
            vars[stmt.name] = i;
            if (run(stmt.body)) return true;
          }
          break;
        }
      }
    }
    return false;
  }

  run(parse(source));
  for (const [name, list] of Object.entries(arrays)) list.forEach((v, i) => (vars[`${name}[${i}]`] = v));
  return vars;
}
