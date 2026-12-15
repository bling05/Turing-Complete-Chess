import { useCallback, useEffect, useState } from "react";
import { challenges } from "../challenges";
import { examples } from "../examples";
import type { View } from "../sim/timeline";
import { atLeast, track, trackOnce } from "../track";
import ChallengePanel from "../ui/ChallengePanel";
import CodeEditor from "../ui/CodeEditor";
import LanguageGuide from "../ui/LanguageGuide";
import ExampleHelp from "../ui/ExampleHelp";
import { useLiveProgram } from "../ui/useLiveProgram";
import Viewer from "../ui/Viewer";

function encode(source: string): string {
  const bytes = new TextEncoder().encode(source);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decode(text: string): string {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

const VIEWS: View[] = ["graph", "machine"];
const urlParams = () => new URLSearchParams(window.location.hash.split("?")[1]);
const urlChallenge = () => challenges.find((c) => c.id === urlParams().get("challenge"));

function startingView(): View {
  const params = urlParams();
  const view = VIEWS.find((v) => v === params.get("view"));
  if (view) return view;
  const challenge = urlChallenge();
  if (challenge) return challenge.view ?? "machine";
  return examples.find((e) => e.id === params.get("example"))?.opens ?? "machine";
}

function startingSource(): string {
  const params = urlParams();
  const challenge = urlChallenge();
  if (challenge) return challenge.starter;
  const code = params.get("code");
  if (code) {
    try {
      return decode(code);
    } catch {
      // Fall through to an example if the link is damaged.
    }
  }
  return (examples.find((e) => e.id === (params.get("example") ?? "addition")) ?? examples[0]).source;
}

export default function Playground() {
  const [source, setSource] = useState(startingSource);
  const [challenge, setChallenge] = useState(urlChallenge);
  const [runningLine, setRunningLine] = useState<number>();
  const [hoverLine, setHoverLine] = useState<number>();
  const [linkedLines, setLinkedLines] = useState<number[]>([]);
  const [showRaw, setShowRaw] = useState(false);
  const [view, setView] = useState(startingView);
  const { built, failed, note, playKey, edit, run, load } = useLiveProgram(source, view);
  const [fitKey, setFitKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [exampleId, setExampleId] = useState(() => examples.find((e) => e.source === source)?.id);
  const [helpOpen, setHelpOpen] = useState(false);
  const shownExample = examples.find((e) => e.id === exampleId);

  // After an edit, line numbers may not match the board yet.
  const upToDate = built?.source === source;

  const onLine = useCallback((line: number | undefined) => setRunningLine(line), []);

  useEffect(() => {
    if (urlParams().has("code")) trackOnce("shared-link-opened");
  }, []);

  // Only which example it is gets counted, never anyone's code.
  const name = examples.find((e) => e.source === built?.source)?.id ?? "own";
  function onEnd(moves: number, stalemate: boolean) {
    track(`end-${name}-${view}`);
    track(stalemate ? "stalemate" : "checkmate");
    if (name === "own") track(`end-own-at-least-${atLeast(moves)}-moves`);
  }

  function onEdit(text: string) {
    // Loading an example also changes the editor.
    if (text === source) return;
    trackOnce("edit");
    setSource(text);
    edit(text);
  }

  function loadExample(id: string) {
    const example = examples.find((e) => e.id === id);
    if (!example) return;
    setSource(example.source);
    load(example.source, () => {
      setChallenge(undefined);
      setView(example.opens);
      setExampleId(id);
      setFitKey((key) => key + 1);
    });
  }

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}#/playground?code=${encode(source)}&view=${view}`;
    await navigator.clipboard.writeText(url);
    track("share");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="playground">
      <div className="editor-pane">
        {challenge && <ChallengePanel challenge={challenge} source={source} />}
        <div className="row">
          <button className="primary" onClick={() => run(source)}>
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
          onChange={onEdit}
          runningLine={upToDate ? runningLine : undefined}
          linkedLines={upToDate ? linkedLines : undefined}
          onHoverLine={setHoverLine}
          errorLine={failed?.source === source ? failed.line : undefined}
        />
        {failed && <p className="warn">{failed.error}</p>}
        {note && <p className="muted">{note}</p>}
        <p className="muted small">
          Python-style code with whole numbers and arrays like <code>a = [3, 1, 2]</code>. <code>plot(a, b)</code> picks the two variables the
          king's position shows; the program ending is the checkmate. Raw instructions like <code>INC a</code> and <code>JZ a L7</code> work too.
        </p>
      </div>
      <div className="viewer-pane">
        {built ? (
          <Viewer
            program={built.program}
            machine={built.machine}
            stored={!built.storedReason}
            storedReason={built.storedReason}
            view={view}
            onViewChange={setView}
            visual={shownExample?.visual}
            source={built.source}
            showRaw={showRaw}
            onLine={onLine}
            hoverLine={upToDate ? hoverLine : undefined}
            onHoverLines={setLinkedLines}
            onStart={() => track(`run-${name}`)}
            onEnd={onEnd}
            onClip={() => track("clip")}
            playKey={playKey}
            fitKey={fitKey}
            initialSpeed={shownExample?.speed}
          />
        ) : (
          <div className="empty">Fix the error to run the program.</div>
        )}
      </div>
      {helpOpen && shownExample && <ExampleHelp example={shownExample} onClose={() => setHelpOpen(false)} />}
    </div>
  );
}
