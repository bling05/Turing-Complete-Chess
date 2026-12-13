import { examples } from "../examples";

export default function Examples() {
  return (
    <section>
      <h1>Examples</h1>
      <div className="cards">
        {examples.map((example) => (
          <article key={example.id} className="card">
            <h2>{example.title}</h2>
            <p>{example.summary}</p>
            <pre>{example.source}</pre>
            <a className="button" href={`#/playground?example=${example.id}`}>
              Open in Playground
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
