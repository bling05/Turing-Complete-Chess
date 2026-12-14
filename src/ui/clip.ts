// H.264 first, since most sites that take video uploads accept it.
const TYPES = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"];
const LONG_SIDE = 1280;
const FPS = 30;
const BITS_PER_SECOND = 8_000_000;
const ADDRESS = "bling05.github.io/Turing-Complete-Chess";

const canRecord = typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
export const clipType = canRecord ? TYPES.find((type) => MediaRecorder.isTypeSupported(type)) : undefined;

const even = (n: number) => 2 * Math.round(n / 2);

// Records the board inside `host`, with its confetti, its banner and the site's address.
export function recordClip(host: HTMLElement, type: string) {
  const board = host.querySelector<HTMLCanvasElement>("canvas.board")!;
  const confetti = host.querySelector<HTMLCanvasElement>("canvas.confetti");
  const { width, height } = host.getBoundingClientRect();
  const scale = LONG_SIDE / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = even(width * scale);
  canvas.height = even(height * scale);
  const ctx = canvas.getContext("2d")!;

  function label(text: string, size: number, x: number, y: number) {
    ctx.font = `${size}px "Noto Sans", system-ui, sans-serif`;
    const wide = ctx.measureText(text).width + size * 1.4;
    ctx.fillStyle = "rgba(22, 21, 18, 0.85)";
    ctx.beginPath();
    ctx.roundRect(x - wide / 2, y - size, wide, size * 2, 6);
    ctx.fill();
    ctx.fillStyle = "#e8e6e3";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y);
    return wide;
  }

  let frame = 0;
  const draw = () => {
    ctx.drawImage(board, 0, 0, canvas.width, canvas.height);
    if (confetti) ctx.drawImage(confetti, 0, 0, canvas.width, canvas.height);
    const banner = host.querySelector(".banner")?.textContent;
    if (banner) label(banner, 34, canvas.width / 2, 56);
    ctx.font = '18px "Noto Sans", system-ui, sans-serif';
    label(ADDRESS, 18, canvas.width - ctx.measureText(ADDRESS).width / 2 - 28, canvas.height - 32);
    frame = requestAnimationFrame(draw);
  };
  draw();

  const chunks: Blob[] = [];
  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: BITS_PER_SECOND });
  recorder.ondataavailable = ({ data }) => chunks.push(data);
  recorder.start();

  // Nothing is drawn in a hidden tab, so the recording waits too.
  const onVisibility = () => {
    if (recorder.state === "inactive") return;
    if (document.hidden) recorder.pause();
    else recorder.resume();
  };
  document.addEventListener("visibilitychange", onVisibility);

  function cancel() {
    cancelAnimationFrame(frame);
    document.removeEventListener("visibilitychange", onVisibility);
    if (recorder.state !== "inactive") recorder.stop();
    stream.getTracks().forEach((track) => track.stop());
  }

  const finish = () =>
    new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: type.split(";")[0] }));
      cancel();
    });

  return { cancel, finish };
}

export function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${name}.${blob.type.split("/")[1]}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
