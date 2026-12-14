import { thumbnail, type Request } from "./thumbnails";

self.onmessage = ({ data }: MessageEvent<Request>) => {
  self.postMessage({ id: data.id, result: thumbnail(data.source, data.files) });
};
