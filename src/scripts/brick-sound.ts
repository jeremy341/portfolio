// Brick noises: short clips cut from recordings of real bricks (public/sfx).
export type Noise = "break" | "step1" | "step2" | "snap" | "click" | "pick";

let sound = true;
try {
  sound = localStorage.getItem("brick-sound") !== "off";
} catch {}

const NAMES: Noise[] = ["break", "step1", "step2", "snap", "click", "pick"];
let audio: AudioContext | undefined;
const clips = new Map<Noise, Promise<AudioBuffer | null>>();
function load(name: Noise) {
  let clip = clips.get(name);
  if (!clip)
    clips.set(name, (clip = fetch(`/sfx/${name}.mp3`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject()))
      .then((data) => audio!.decodeAudioData(data))
      .catch(() => null)));
  return clip;
}

/** Plays a clip. The pitch wavers a little, so the same brick never sounds twice the same. */
export function play(name: Noise, loud = 1, delay = 0, rate = 1) {
  if (!sound) return;
  if (!audio) {
    audio = new AudioContext();
    NAMES.forEach(load);
  }
  void audio.resume();
  const at = audio.currentTime + delay;
  void load(name).then((buffer) => {
    if (!buffer || !audio) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    // The crash is played exactly as recorded; the little clicks vary.
    source.playbackRate.value = name === "break" ? rate : rate * (0.96 + Math.random() * 0.08);
    const gain = audio.createGain();
    gain.gain.value = loud;
    source.connect(gain).connect(audio.destination);
    source.start(Math.max(at, audio.currentTime));
  });
}

const switches = new Set<HTMLButtonElement>();
const show = () => switches.forEach((button) => button.setAttribute("aria-pressed", String(sound)));

export function soundSwitch(button: HTMLButtonElement | null) {
  if (!button || switches.has(button)) return;
  switches.add(button);
  show();
  button.addEventListener("click", () => {
    sound = !sound;
    show();
    try {
      localStorage.setItem("brick-sound", sound ? "on" : "off");
    } catch {}
    play("click");
  });
}
