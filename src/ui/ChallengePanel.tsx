import { useEffect, useRef, useState } from "react";
import { challenges, type Challenge } from "../challenges";
import type { Result } from "../challenges/check";
import { markSolved } from "../challenges/progress";
import { track } from "../track";

export default function ChallengePanel({ challenge, source }: { challenge: Challenge; source: string }) {
  const [checking, setChecking] = useState(false);
  const [answer, setAnswer] = useState<{ source: string; result: Result }>();
  const worker = useRef<Worker>(undefined);
  const next = challenges[challenges.indexOf(challenge) + 1];
  const result = answer?.source === source ? answer.result : undefined;

  useEffect(() => {
    track(`challenge-open-${challenge.id}`);
    return () => worker.current?.terminate();
  }, [challenge]);

  function check() {
    track(`challenge-check-${challenge.id}`);
    worker.current?.terminate();
    worker.current = new Worker(new URL("../challenges/check.worker.ts", import.meta.url), { type: "module" });
    worker.current.onmessage = ({ data }: MessageEvent<Result>) => {
      setChecking(false);
      setAnswer({ source, result: data });
      if (!data.passed) return;
      markSolved(challenge.id, data.moves);
      track(`challenge-solved-${challenge.id}`);
    };
    worker.current.postMessage({ id: challenge.id, source });
    setChecking(true);
  }

  return (
    <div className="challenge">
      <h2>{challenge.title}</h2>
      <p>{challenge.goal}</p>
      <details key={challenge.id}>
        <summary>Hint</summary>
        <p>{challenge.hint}</p>
      </details>
      <div className="row">
        <button className="primary" onClick={check} disabled={checking}>
          {checking ? "Checking…" : "Check"}
        </button>
        {result?.passed && next && (
          <a className="button" href={`#/playground?challenge=${next.id}`}>
            Next challenge
          </a>
        )}
        <a href="#/challenges">All challenges</a>
      </div>
      <p role="status" className={result?.passed ? "good" : "warn"}>
        {result?.message}
      </p>
    </div>
  );
}
