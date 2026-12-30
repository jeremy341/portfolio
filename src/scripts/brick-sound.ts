// A plastic clack, made on the spot: a short burst of noise and a quick high knock. Not a recording.
let sound = true;
try {
  sound = localStorage.getItem("brick-sound") !== "off";
} catch {}

let audio: AudioContext | undefined;
let noise: AudioBuffer | undefined;
export const clack = (pitch: number, loud: number, delay = 0) => {
  if (!sound) return;
  audio ??= new AudioContext();
  void audio.resume();
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate / 20, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * 0.004));
  }
  const at = audio.currentTime + delay;
  const hiss = audio.createBufferSource();
  hiss.buffer = noise;
  const band = audio.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = pitch * 2.6;
  band.Q.value = 1.6;
  const gain = audio.createGain();
  gain.gain.value = loud;
  hiss.connect(band).connect(gain).connect(audio.destination);
  hiss.start(at);
  const knock = audio.createOscillator();
  knock.type = "triangle";
  knock.frequency.setValueAtTime(pitch, at);
  knock.frequency.exponentialRampToValueAtTime(pitch * 0.6, at + 0.05);
  const fade = audio.createGain();
  fade.gain.setValueAtTime(loud * 0.5, at);
  fade.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
  knock.connect(fade).connect(audio.destination);
  knock.start(at);
  knock.stop(at + 0.07);
};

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
    clack(640, 0.5);
  });
}
