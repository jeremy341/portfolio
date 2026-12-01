// A small original chiptune loop, synthesized live with the Web Audio API: a lead on a square wave,
// a bass on a triangle wave and two noise drums. It was composed for this site and is not a version
// of any game's music. It is the fallback for pixel-music.ts, which plays real tracks and only
// turns to this when those cannot load.

const RESUME_KEY = "jd:chiptune-resume";

/** How far the whole tune is moved, in semitones. */
const TRANSPOSE = -6;
const MUSIC_GAIN = 0.075;
const BPM = 150;
const STEP = 60 / BPM / 4; // one sixteenth note, in seconds

// --- The tune: eight bars of 16 steps, in G major. Notes are "name:steps"; "R" is a rest.
const lead = [
  "G5:2 B5:2 D6:3 B5:1 A5:2 G5:2 E5:4",
  "F#5:2 A5:2 C6:3 A5:1 G5:2 F#5:2 D5:4",
  "E5:2 G5:2 B5:3 G5:1 A5:2 B5:2 C6:4",
  "B5:3 A5:1 G5:2 A5:2 B5:2 G5:2 D5:4",
  "E6:2 D6:2 B5:4 D6:2 B5:2 G5:4",
  "C6:2 B5:2 A5:4 C6:2 A5:2 F#5:4",
  "G5:2 A5:2 B5:2 D6:2 E6:4 D6:2 B5:2",
  "A5:4 B5:2 A5:2 G5:8",
].join(" ");
// The chord root under each bar, and the fifth above it.
const roots: [string, string][] = [["G2", "D3"], ["D2", "A2"], ["C2", "G2"], ["D2", "A2"], ["E2", "B2"], ["A2", "E3"], ["C2", "G2"], ["D2", "A2"]];

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function hz(name: string): number {
  const match = /^([A-G])(#?)(\d)$/.exec(name);
  if (!match) throw new Error("bad note " + name);
  const midi = 12 * (Number(match[3]) + 1) + SEMITONES[match[1]] + (match[2] ? 1 : 0);
  return 440 * 2 ** ((midi - 69 + TRANSPOSE) / 12);
}
const octaveUp = (name: string) => name.replace(/\d/, (d) => String(Number(d) + 1));

type Voice = { kind: "lead" | "bass" | "hat" | "snare"; freq: number; steps: number };
const LOOP = roots.length * 16;
const events: Voice[][] = Array.from({ length: LOOP }, () => []);

let at = 0;
for (const token of lead.split(" ")) {
  const [name, length] = token.split(":");
  const steps = Number(length);
  if (name !== "R") events[at].push({ kind: "lead", freq: hz(name), steps });
  at += steps;
}
roots.forEach(([root, fifth], bar) => {
  // root, octave, root, octave, root, octave, fifth, octave: a bouncing bass
  const pattern = [root, octaveUp(root), root, octaveUp(root), root, octaveUp(root), fifth, octaveUp(root)];
  // The bass stays above 55 Hz, so small speakers can still play it.
  pattern.forEach((note, i) => events[bar * 16 + i * 2].push({ kind: "bass", freq: hz(note) < 55 ? hz(note) * 2 : hz(note), steps: 2 }));
  for (const step of [2, 6, 10, 14]) events[bar * 16 + step].push({ kind: "hat", freq: 0, steps: 1 });
  for (const step of [4, 12]) events[bar * 16 + step].push({ kind: "snare", freq: 0, steps: 1 });
});

// --- The player.
let context: AudioContext | undefined;
let master: GainNode | undefined;
let noise: AudioBuffer | undefined;
let timer = 0;
let nextStep = 0;
let nextTime = 0;
let playing = false;

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.3), ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

function voice(ctx: AudioContext, out: GainNode, v: Voice, time: number) {
  const length = v.steps * STEP;
  const env = ctx.createGain();
  env.connect(out);
  if (v.kind === "hat" || v.kind === "snare") {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = v.kind === "hat" ? "highpass" : "bandpass";
    filter.frequency.value = v.kind === "hat" ? 7000 : 1800;
    const peak = v.kind === "hat" ? 0.10 : 0.20;
    const tail = v.kind === "hat" ? 0.04 : 0.11;
    env.gain.setValueAtTime(peak, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + tail);
    source.connect(filter).connect(env);
    source.start(time);
    source.stop(time + tail + 0.02);
    return;
  }
  const osc = ctx.createOscillator();
  osc.type = v.kind === "lead" ? "square" : "triangle";
  osc.frequency.value = v.freq;
  const peak = v.kind === "lead" ? 0.15 : 0.34;
  const hold = Math.max(0.02, length * 0.82);
  env.gain.setValueAtTime(0.0001, time);
  env.gain.linearRampToValueAtTime(peak, time + 0.006);
  env.gain.setValueAtTime(peak * 0.8, time + hold);
  env.gain.linearRampToValueAtTime(0.0001, time + length);
  osc.connect(env);
  osc.start(time);
  osc.stop(time + length + 0.01);
}

function pump() {
  if (!context || !master) return;
  while (nextTime < context.currentTime + 0.3) {
    for (const v of events[nextStep]) voice(context, master, v, nextTime);
    nextStep = (nextStep + 1) % LOOP;
    nextTime += STEP;
  }
  timer = window.setTimeout(pump, 60);
}

function resumeStep(): number {
  try {
    const saved = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? "null") as { step: number; at: number } | null;
    if (saved && Date.now() - saved.at < 6000) return (saved.step + Math.round((Date.now() - saved.at) / 1000 / STEP)) % LOOP;
  } catch { /* start from the top */ }
  return 0;
}

function remember() {
  if (!playing) return;
  try { sessionStorage.setItem(RESUME_KEY, JSON.stringify({ step: nextStep, at: Date.now() })); } catch { /* ignore */ }
}

export function startChiptune() {
  if (playing) return;
  const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) return;
  try {
    if (!context) {
      context = new Audio({ latencyHint: "playback" });
      master = context.createGain();
      master.gain.value = MUSIC_GAIN;
      master.connect(context.destination);
    }
    master!.gain.cancelScheduledValues(context.currentTime);
    master!.gain.setValueAtTime(MUSIC_GAIN, context.currentTime);
    playing = true;
    document.documentElement.dataset.music = "on";
    void context.resume().then(() => {
      if (!playing || !context) return;
      nextStep = resumeStep();
      nextTime = context.currentTime + 0.06;
      pump();
    }).catch(() => { playing = false; delete document.documentElement.dataset.music; });
  } catch {
    playing = false;
  }
}

export function stopChiptune() {
  if (!playing) return;
  remember();
  playing = false;
  window.clearTimeout(timer);
  delete document.documentElement.dataset.music;
  // Stop quickly but without a click: fade the master down, then suspend.
  if (context && master) {
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0.0001, now + 0.12);
    const ctx = context;
    window.setTimeout(() => { if (!playing) void ctx.suspend().catch(() => {}); master && (master.gain.value = MUSIC_GAIN); }, 180);
  }
}

window.addEventListener("pagehide", remember);
