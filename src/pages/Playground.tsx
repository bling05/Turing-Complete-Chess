import { useState } from "react";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import { LangError } from "../lang/lexer";
import { run } from "../lang/machine";

function startingSource() {
  const id = new URLSearchParams(window.location.hash.split("?")[1]).get("example");
  return (examples.find((e) => e.id === id) ?? examples[0]).source;
}

type Result = { vars: [string, number][]; steps: number; halted: boolean } | { error: string };

export default function Playground() {
  const [source, setSource] = useState(startingSource);
  const [result, setResult] = useState<Result>();

  function runProgram() {
    try {
      const program = compile(source);
      const state = run(program);
      setResult({ vars: program.vars.map((name) => [name, state.regs[name]]), steps: state.steps, halted: state.halted });
    } catch (error) {
      if (!(error instanceof LangError)) throw error;
      setResult({ error: `line ${error.line}: ${error.message}` });
    }
  }

  return (
    <section>
      <h1>Playground</h1>
      <p className="muted">The board view is coming soon. For now, programs run on the plain interpreter.</p>
      <textarea className="editor" value={source} onChange={(e) => setSource(e.target.value)} spellCheck={false} rows={14} />
      <div className="row">
        <button onClick={runProgram}>Run</button>
      </div>
      {result && "error" in result && <p className="warn">{result.error}</p>}
      {result && "vars" in result && (
        <div className="status">
          <p>
            {result.halted ? "Finished" : "Stopped (step limit)"} after {result.steps.toLocaleString()} steps.
          </p>
          <table>
            <tbody>
              {result.vars.map(([name, value]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{value.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
