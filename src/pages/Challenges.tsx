import { challenges } from "../challenges";
import { readSolved } from "../challenges/progress";

export default function Challenges() {
  const solved = readSolved();
  const count = challenges.filter(({ id }) => id in solved).length;
  return (
    <section>
      <h1>Challenges</h1>
      <p>Small programs to write yourself, from easy to hard.</p>
      <p className="muted small">
        {count} of {challenges.length} solved
      </p>
      <div className="cards">
        {challenges.map(({ id, title, goal }, i) => (
          <article key={id} className="card challenge-card">
            <h2>
              {i + 1}. {title}
              {id in solved && (
                <span className="good" role="img" aria-label="Solved" title="Solved">
                  ✓
                </span>
              )}
            </h2>
            <p>{goal}</p>
            {solved[id] > 0 && <p className="muted small">Your best: {solved[id].toLocaleString("en-US")} moves</p>}
            <a className="button" href={`#/playground?challenge=${id}`}>
              {id in solved ? "Try again" : "Start"}
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
