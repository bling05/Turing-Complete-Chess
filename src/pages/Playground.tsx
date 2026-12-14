import { useCallback, useState } from "react";
import { examples } from "../examples";
import { compile } from "../lang/compile";
import { LangError } from "../lang/lexer";
import type { Program } from "../lang/machine";
import { isRaw, parseRaw } from "../lang/raw";
import { machineProgram } from "../sim/machineRun";
import type { View } from "../sim/timeline";
import CodeEditor from "../ui/CodeEditor";
import LanguageGuide from "../ui/LanguageGuide";
import ExampleHelp from "../ui/ExampleHelp";
import Viewer from "../ui/Viewer";

function encode(source: string): string {
  const bytes = new TextEncoder().encode(source);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(text: string): string {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

const urlParams = () => new URLSearchParams(window.location.hash.split("?")[1]);

function startingView(): View {
  const params = urlParams();
  if (params.get("view") === "machine" || params.get("view") === "graph") return params.get("view") as View;
  return examples.find((e) => e.id === params.get("example"))?.opens ?? "machine";
}

function startingSource(): string {
  const params = urlParams();
  const code = params.get("code");
  if (code) {
    try {
      return decode(code);
    } catch {
      // Fall through to an example if the link is damaged.
    }
  }
  return (examples.find((e) => e.id === params.get("example")) ?? examples[0]).source;
}

type Compiled = { program: Program; machine?: Program } | { error: string; line: number };

function tryCompile(source: string): Compiled {
  try {
    if (isRaw(source)) return { program: parseRaw(source) };
    const program = compile(source);
    return { program, machine: machineProgram(source).program };
  } catch (error) {
    if (!(error instanceof LangError)) throw error;
    return { error: `Line ${error.line}: ${error.message}`, line: error.line };
  }
}

export default function Playground() {
  const [source, setSource] = useState(startingSource);
  const [compiled, setCompiled] = useState(() => tryCompile(source));
  const [runningLine, setRunningLine] = useState<number>();
  const [showRaw, setShowRaw] = useState(false);
  const [view, setView] = useState(startingView);
  const [copied, setCopied] = useState(false);
  const [exampleId, setExampleId] = useState(() => examples.find((e) => e.source === source)?.id);
  const [helpOpen, setHelpOpen] = useState(false);
  const shownExample = examples.find((e) => e.id === exampleId);

  const onLine = useCallback((line: number | undefined) => setRunningLine(line), []);

  function run() {
    setCompiled(tryCompile(source));
  }

  function loadExample(id: string) {
    const example = examples.find((e) => e.id === id);
    if (!example) return;
    setSource(example.source);
    setCompiled(tryCompile(example.source));
    setView(example.opens);
    setExampleId(id);
  }

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}#/playground?code=${encode(source)}&view=${view}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="playground">
      <div className="editor-pane">
        <div className="row">
          <button className="primary" onClick={run}>
            Run
          </button>
          <select value={examples.find((e) => e.source === source)?.id ?? ""} onChange={(e) => loadExample(e.target.value)} aria-label="Load an example">
            <option value="" disabled>
              Load example…
            </option>
            {examples.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
          {shownExample && (
            <button className={helpOpen ? "active" : undefined} onClick={() => setHelpOpen(!helpOpen)} aria-label="How this example works" title="How this example works">
              ?
            </button>
          )}
          <button onClick={share}>{copied ? "Link copied" : "Share"}</button>
          <label>
            <input type="checkbox" checked={showRaw} onChange={(e) => setShowRaw(e.target.checked)} /> Raw instructions
          </label>
        </div>
        <LanguageGuide />
        <CodeEditor
          value={source}
          onChange={setSource}
          runningLine={"program" in compiled ? runningLine : undefined}
          errorLine={"error" in compiled ? compiled.line : undefined}
        />
        {"error" in compiled && <p className="warn">{compiled.error}</p>}
        <p className="muted small">
          Python-style code with whole numbers and arrays like <code>a = [3, 1, 2]</code>. <code>plot(a, b)</code> picks the two variables the
          king's position shows; the program ending is the checkmate. Raw instructions like <code>INC a</code> and <code>JZ a L7</code> work too.
        </p>
      </div>
      <div className="viewer-pane">
        {"program" in compiled ? <Viewer program={compiled.program} machine={compiled.machine} view={view} onViewChange={setView} visual={shownExample?.visual} source={source} showRaw={showRaw} onLine={onLine} /> : <div className="empty">Fix the error to run the program.</div>}
      </div>
      {helpOpen && shownExample && <ExampleHelp example={shownExample} onClose={() => setHelpOpen(false)} />}
    </div>
  );
}
