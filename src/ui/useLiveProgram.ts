import { useEffect, useRef, useState } from "react";
import { check, type Checked, type Failed } from "../sim/check";
import type { View } from "../sim/timeline";

const TYPING_PAUSE_MS = 500;
// Each square of a tower takes two pawns.
const MAX_LIVE_HEIGHT = 50_000;

const sameProgram = (a: Checked, b: Checked) => JSON.stringify([a.program, a.machine]) === JSON.stringify([b.program, b.machine]);

// Why an edit should wait for Run instead of changing the board by itself.
function holdReason(next: Checked, shown: Checked | undefined, view: View) {
  if (view !== "machine" || !shown) return undefined;
  if (shown.machine && next.reason) return `The Machine view can't show this: ${next.reason}. Press Run to see it in the Graph view.`;
  if (next.height > MAX_LIVE_HEIGHT) return "This needs a very big board. Press Run to build it.";
  return undefined;
}

// Checks code in a worker and keeps the last version that worked.
export function useLiveProgram(start: string, view: View) {
  const [first] = useState(() => check(start));
  const [built, setBuilt] = useState(() => ("program" in first ? first : undefined));
  const [failed, setFailed] = useState(() => ("error" in first ? first : undefined));
  const [note, setNote] = useState<string>();
  const [playKey, setPlayKey] = useState(0);
  const worker = useRef<Worker>(undefined);
  const timer = useRef<number>(undefined);

  const latest = useRef({ built, view });
  useEffect(() => {
    latest.current = { built, view };
  });

  function cancel() {
    clearTimeout(timer.current);
    worker.current?.terminate();
    worker.current = undefined;
  }
  useEffect(() => cancel, []);

  function send(source: string, done: (result: Checked) => void) {
    cancel();
    worker.current = new Worker(new URL("../sim/check.worker.ts", import.meta.url), { type: "module" });
    worker.current.onmessage = ({ data }: MessageEvent<Checked | Failed>) => {
      cancel();
      setNote(undefined);
      setFailed("error" in data ? data : undefined);
      if ("program" in data) done(data);
    };
    worker.current.postMessage(source);
  }

  // A new comment or space shouldn't restart the run, so the same program is kept.
  function show(result: Checked) {
    const shown = latest.current.built;
    setBuilt(shown && sameProgram(result, shown) ? { ...shown, source: result.source } : result);
  }

  function edit(source: string) {
    cancel();
    timer.current = window.setTimeout(() => {
      send(source, (result) => {
        const hold = holdReason(result, latest.current.built, latest.current.view);
        if (hold) setNote(hold);
        else show(result);
      });
    }, TYPING_PAUSE_MS);
  }

  function run(source: string) {
    send(source, (result) => {
      show(result);
      setPlayKey((key) => key + 1);
    });
  }

  // `apply` runs together with the new board, so both change at once.
  function load(source: string, apply: () => void) {
    send(source, (result) => {
      setBuilt(result);
      apply();
    });
  }

  return { built, failed, note, playKey, edit, run, load };
}
