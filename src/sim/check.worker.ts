import { check } from "./check";

self.onmessage = ({ data }: MessageEvent<string>) => {
  self.postMessage(check(data));
};
