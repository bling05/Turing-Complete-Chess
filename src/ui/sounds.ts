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

// A soft bell: a sine with a quiet overtone, struck gently and left to fade.
function chime(ctx: BaseAudioContext, frequency: number, volume: number, delay: number) {
  const start = ctx.currentTime + delay;
  const seconds = 0.9;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  gain.connect(ctx.destination);
  for (const [overtone, level] of [
    [1, 1],
    [2, 0.18],
  ]) {
    const oscillator = ctx.createOscillator();
    oscillator.frequency.value = frequency * overtone;
    const mix = ctx.createGain();
    mix.gain.value = level;
    oscillator.connect(mix).connect(gain);
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }
}

// Two quiet notes, like a game ending on lichess: up for checkmate, down for stalemate.
export function ending(ctx: BaseAudioContext, stalemate: boolean, volume = 1) {
  const [first, second] = stalemate ? [523, 392] : [523, 659];
  chime(ctx, first, 0.16 * volume, 0);
  chime(ctx, second, 0.16 * volume, 0.13);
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
    case "stalemate":
      clip(ctx, tap, 0.5 * volume);
      ending(ctx, sound === "stalemate", volume);
      break;
  }
}
