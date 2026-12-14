// H.264 first, since most sites that take video uploads accept it.
const TYPES = ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/webm;codecs=vp9", "video/webm"];
const LONG_SIDE = 1280;
const FPS = 30;
const BITS_PER_SECOND = 8_000_000;
const ADDRESS = "bling05.github.io/Turing-Complete-Chess";

const canRecord = typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype;
export const clipType = canRecord ? TYPES.find((type) => MediaRecorder.isTypeSupported(type)) : undefined;

const even = (n: number) => 2 * Math.round(n / 2);

const FONT = '"Noto Sans", system-ui, sans-serif';

// Draws the pictures in the board's corner. An SVG has to load as an image
// first, so each one shows its latest loaded version.
function pictureDrawer(host: HTMLElement, ctx: CanvasRenderingContext2D, scale: number) {
  const latest = new Map<Element, { markup: string; image?: HTMLImageElement; loading: boolean }>();

  function load(svg: SVGElement, width: number, height: number) {
    const entry = latest.get(svg) ?? { markup: "", loading: false };
    latest.set(svg, entry);
    const markup = svg.outerHTML;
    if (entry.loading || markup === entry.markup) return entry.image;
    const copy = svg.cloneNode(true) as SVGElement;
    copy.setAttribute("width", String(width));
    copy.setAttribute("height", String(height));
    copy.setAttribute("font-family", FONT);
    const image = new Image();
    image.onload = () => Object.assign(entry, { image, loading: false });
    image.onerror = () => (entry.loading = false);
    Object.assign(entry, { markup, loading: true });
    image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    return entry.image;
  }

  return () => {
    const board = host.getBoundingClientRect();
    for (const svg of host.querySelectorAll<SVGElement>("svg.visual, svg.queens-board")) {
      const box = svg.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(svg).paddingLeft) * scale;
      const [x, y, width, height] = [box.left - board.left, box.top - board.top, box.width, box.height].map((v) => v * scale);
      const image = load(svg, width - 2 * pad, height - 2 * pad);
      if (!image) continue;
      ctx.fillStyle = "rgba(22, 21, 18, 0.88)";
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, pad);
      ctx.fill();
      ctx.drawImage(image, x + pad, y + pad, width - 2 * pad, height - 2 * pad);
    }
  };
}

// Records the board inside `host`, with its pictures, confetti, banner and the site's address.
export function recordClip(host: HTMLElement, type: string) {
  const board = host.querySelector<HTMLCanvasElement>("canvas.board")!;
  const confetti = host.querySelector<HTMLCanvasElement>("canvas.confetti");
  const { width, height } = host.getBoundingClientRect();
  const scale = LONG_SIDE / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = even(width * scale);
  canvas.height = even(height * scale);
  const ctx = canvas.getContext("2d")!;
  const drawPictures = pictureDrawer(host, ctx, scale);

  function label(text: string, size: number, x: number, y: number) {
    ctx.font = `${size}px ${FONT}`;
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
    drawPictures();
    if (confetti) ctx.drawImage(confetti, 0, 0, canvas.width, canvas.height);
    const banner = host.querySelector(".banner")?.textContent;
    if (banner) label(banner, 34, canvas.width / 2, 56);
    ctx.font = `18px ${FONT}`;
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
