export class LangError extends Error {
  constructor(
    public line: number,
    message: string,
  ) {
    super(message);
  }
}

export type Token =
  | { kind: "name"; value: string; line: number }
  | { kind: "number"; value: number; line: number }
  | { kind: "op"; value: string; line: number }
  | { kind: "newline" | "indent" | "dedent" | "eof"; line: number };

const OPS = ["//", "==", "!=", "<=", ">=", "+=", "-=", "+", "-", "*", "/", "%", "<", ">", "=", "(", ")", "[", "]", ":", ","];

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const indents = [0];
  const lines = source.replace(/\t/g, "    ").split(/\r?\n/);

  lines.forEach((text, i) => {
    const line = i + 1;
    const code = text.replace(/#.*/, "").trimEnd();
    if (!code) return;

    const indent = code.length - code.trimStart().length;
    if (indent > indents[indents.length - 1]) {
      indents.push(indent);
      tokens.push({ kind: "indent", line });
    }
    while (indent < indents[indents.length - 1]) {
      indents.pop();
      tokens.push({ kind: "dedent", line });
    }
    if (indent !== indents[indents.length - 1]) {
      throw new LangError(line, "the indentation doesn't line up with the lines above");
    }

    let pos = indent;
    while (pos < code.length) {
      const rest = code.slice(pos);
      let match: RegExpMatchArray | null;
      if ((match = rest.match(/^\s+/))) {
        pos += match[0].length;
      } else if (rest.match(/^\d+\.\d*/)) {
        throw new LangError(line, "only whole numbers are allowed");
      } else if ((match = rest.match(/^\d+/))) {
        tokens.push({ kind: "number", value: Number(match[0]), line });
        pos += match[0].length;
      } else if ((match = rest.match(/^[A-Za-z_]\w*/))) {
        tokens.push({ kind: "name", value: match[0], line });
        pos += match[0].length;
      } else {
        const op = OPS.find((o) => rest.startsWith(o));
        if (!op) throw new LangError(line, `unexpected character "${rest[0]}"`);
        tokens.push({ kind: "op", value: op, line });
        pos += op.length;
      }
    }
    tokens.push({ kind: "newline", line });
  });

  const last = Math.max(lines.length, 1);
  while (indents.length > 1) {
    indents.pop();
    tokens.push({ kind: "dedent", line: last });
  }
  tokens.push({ kind: "eof", line: last });
  return tokens;
}
