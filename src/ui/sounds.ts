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

function clip(ctx: AudioContext, name: string, volume: number) {
  const buffer = clips.get(name);
  if (!buffer) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(ctx.destination);
  source.start();
}

function note(ctx: AudioContext, frequency: number, volume: number, delay: number, seconds: number) {
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  oscillator.type = "triangle";
  oscillator.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds);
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
      note(ctx, 880, 0.08 * volume, 0, 0.2);
      break;
    case "checkmate":
      clip(ctx, THUD, 0.8 * volume);
      [262, 330, 392, 523].forEach((frequency, i) => note(ctx, frequency, 0.12 * volume, 0.06 + i * 0.07, 1));
      break;
    case "stalemate":
      clip(ctx, THUD, 0.5 * volume);
      [330, 262].forEach((frequency, i) => note(ctx, frequency, 0.1 * volume, 0.06 + i * 0.16, 0.6));
      break;
  }
}
