export type Sound = "move" | "check" | "checkmate" | "stalemate" | "land" | "thud";

const TAPS = ["wood-light-0", "wood-light-1", "wood-light-2", "wood-light-3", "wood-light-4"];
const THUD = "wood-heavy";

let context: AudioContext | undefined;
const clips = new Map<string, AudioBuffer>();

async function load(ctx: AudioContext, name: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}sounds/${name}.wav`);
  clips.set(name, await ctx.decodeAudioData(await response.arrayBuffer()));
}

// Browsers only start audio during a click or key press.
export function unlockSound() {
  if (!context) {
    const ctx = (context = new AudioContext());
    // A clip that fails to load just stays silent.
    for (const name of [...TAPS, THUD]) load(ctx, name).catch(() => {});
  }
  if (context.state === "suspended") void context.resume();
}

// A lower rate plays the clip slower and deeper, like a heavier piece.
function clip(ctx: AudioContext, name: string, volume: number, rate = 1, delay = 0) {
  const buffer = clips.get(name);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(ctx.destination);
  source.start(ctx.currentTime + delay);
}

export function playSound(sound: Sound, volume = 1) {
  if (context?.state !== "running") return;
  const ctx = context;
  const tap = TAPS[Math.floor(Math.random() * TAPS.length)];
  switch (sound) {
    case "move":
      clip(ctx, tap, 0.5 * volume);
      break;
    case "land":
      clip(ctx, tap, 0.2 * volume);
      break;
    case "thud":
      clip(ctx, THUD, 0.4 * volume);
      break;
    case "check":
      clip(ctx, tap, 0.6 * volume);
      break;
    case "checkmate":
      clip(ctx, tap, 0.6 * volume, 0.8);
      clip(ctx, THUD, 0.55 * volume, 0.9, 0.07);
      break;
    case "stalemate":
      clip(ctx, THUD, 0.45 * volume, 0.75);
      break;
  }
}
