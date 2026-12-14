import { challenges } from ".";
import { checkChallenge } from "./check";

self.onmessage = ({ data }: MessageEvent<{ id: string; source: string }>) => {
  self.postMessage(checkChallenge(challenges.find((c) => c.id === data.id)!, data.source));
};
