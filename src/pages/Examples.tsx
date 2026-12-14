import { useState } from "react";
import { examples } from "../examples";
import ExampleHelp from "../ui/ExampleHelp";
import { QUEEN_FILES } from "../ui/Visual";
import PathPicture, { QueensPicture } from "../ui/PathPicture";

export default function Examples() {
  const [helpId, setHelpId] = useState<string>();
  const help = examples.find((e) => e.id === helpId);
  return (
    <section>
      <h1>Examples</h1>
      <div className="cards">
        {examples.map((example) => (
          <article key={example.id} className="card">
            {example.visual === "queens" ? <QueensPicture source={example.source} files={QUEEN_FILES} /> : <PathPicture source={example.source} />}
            <h2>{example.title}</h2>
            <p>{example.summary}</p>
            <div className="views">
              {example.views.map((view) => (
                <span key={view}>{view === "graph" ? "Graph" : "Machine"} view</span>
              ))}
            </div>
            <pre>{example.source}</pre>
            <div className="row">
              <a className="button" href={`#/playground?example=${example.id}`}>
                Open in Playground
              </a>
              <button onClick={() => setHelpId(example.id)} aria-label={`How ${example.title} works`} title="How it works">
                ?
              </button>
            </div>
          </article>
        ))}
      </div>
      {help && <ExampleHelp example={help} onClose={() => setHelpId(undefined)} />}
    </section>
  );
}
