// Original cartridge-style cues, played from a user gesture before leaving the page.
type Cue = "pipe" | "exit" | "work" | "blog" | "page" | "select" | "hop" | "confirm" | "coin" | "bump" | "stomp" | "eat" | "egg" | "die" | "win" | "kick" | "flutter" | "tongue";
type Note = [number, number, number, OscillatorType, number];
const bank: Record<Cue, Note[]> = {
  select: [[0, 440, 510, "triangle", .037]],
  hop: [[0, 300, 620, "square", .070], [.055, 620, 880, "square", .085]],
  coin: [[0, 880, 880, "square", .060], [.060, 1319, 1319, "square", .260]],
  bump: [[0, 150, 70, "square", .090], [.020, 98, 55, "triangle", .110]],
  confirm: [[0, 660, 660, "square", .045], [.055, 880, 880, "square", .045], [.11, 1320, 1320, "square", .080]],
  pipe: [[0, 488, 335, "square", .050], [.053, 367, 237, "square", .051], [.108, 257, 116, "triangle", .095]],
  exit: [[0, 247, 294, "triangle", .049], [.037, 370, 466, "square", .058]],
  work: [[0, 330, 350, "square", .045], [.041, 494, 550, "triangle", .057]],
  blog: [[0, 622, 587, "triangle", .051], [.043, 415, 392, "triangle", .048]],
  page: [[0, 392, 432, "square", .040], [.035, 587, 625, "triangle", .052]],
  // The 404 platformer.
  stomp: [[0, 220, 120, "square", .060], [.050, 330, 180, "square", .070]],
  eat: [[0, 330, 494, "square", .050], [.055, 494, 740, "square", .050], [.11, 740, 988, "triangle", .090]],
  egg: [[0, 700, 420, "square", .055], [.040, 420, 260, "triangle", .070]],
  die: [[0, 494, 330, "square", .090], [.100, 330, 247, "square", .100], [.210, 247, 124, "triangle", .320]],
  win: [[0, 523, 523, "square", .090], [.100, 659, 659, "square", .090], [.200, 784, 784, "square", .090], [.300, 1047, 1047, "square", .340]],
  kick: [[0, 180, 90, "square", .060], [.030, 260, 130, "triangle", .070]],
  flutter: [[0, 520, 600, "triangle", .040]],
  tongue: [[0, 900, 1500, "triangle", .050]],
};
const storeKey = "jd:sound";
const route = /^(?:\/de)?\/jerrys-world(?:\/|$)/;
let context: AudioContext | undefined;
let output: GainNode | undefined;
let memory = true;
let leaving = false;
let off = false;

function enabled() {
  try { return (localStorage.getItem(storeKey) ?? (memory ? "on" : "off")) !== "off"; }
  catch { return memory; }
}

function play(cue: Cue) {
  if (!enabled() || document.hidden || (context?.state !== "running" && navigator.userActivation && !navigator.userActivation.hasBeenActive)) return false;
  const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) return false;
  try {
    if (!context) {
      context = new Audio({ latencyHint: "interactive" });
      output = context.createGain();
      output.gain.value = .24;
      output.connect(context.destination);
    }
    if (!output) return false;
    const master = output;
    const ctx = context;
    const voice = () => {
      if (!enabled() || document.hidden || ctx.state !== "running") return;
      const start = ctx.currentTime + .004;
      for (const [offset, pitch, end, type, length] of bank[cue]) {
        const t = start + offset;
        const osc = ctx.createOscillator();
        const env = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(pitch, t);
        osc.frequency.exponentialRampToValueAtTime(end, t + length);
        env.gain.setValueAtTime(.0001, t);
        env.gain.linearRampToValueAtTime(type === "square" ? .28 : .48, t + .004);
        env.gain.exponentialRampToValueAtTime(.0001, t + length);
        osc.connect(env).connect(master);
        osc.start(t);
        osc.stop(t + length + .005);
      }
    };
    if (ctx.state === "running") voice();
    else void ctx.resume().then(voice).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

/** Plays one of the short cues from a gesture (Yoshi, the menu). Honors the Sound switch. */
export function cue(name: Cue) {
  return play(name);
}

function cueFor(path: string): Cue | null {
  const from = route.test(location.pathname);
  const to = route.test(path);
  if (!from && !to) return null;
  if (!from) return "pipe";
  if (!to) return "exit";
  if (/\/jerrys-world\/work(?:\/|$)/.test(path)) return "work";
  if (/\/jerrys-world\/blog(?:\/|$)/.test(path)) return "blog";
  return "page";
}

// The four cartridge choices are also a small keyboard menu. Give the newly
// selected item the same short cue for pointer and focus movement, while
// suppressing the focus event browsers often emit immediately after a pointer
// enters a link. Activation remains handled by the delegated click listener.
const menu = document.querySelector<HTMLElement>(".cartridge-menu, .project-stages");
let lastSelection: HTMLAnchorElement | null = null;
let lastSelectionAt = 0;
function selectMenuLink(link: HTMLAnchorElement) {
  const now = performance.now();
  if (lastSelection === link && now - lastSelectionAt < 140) return;
  lastSelection = link;
  lastSelectionAt = now;
  play("select");
}
menu?.addEventListener("pointerover", (event) => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (event.pointerType === "touch" || !link || (event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) return;
  selectMenuLink(link);
});
menu?.addEventListener("focusin", (event) => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (link && menu.contains(link)) selectMenuLink(link);
});

export function followWithEditionCue(href: string) {
  const target = new URL(href, location.href);
  const cue = cueFor(target.pathname);
  if (target.origin !== location.origin || target.pathname === location.pathname || !cue) return false;
  if (leaving) return true;
  if (!play(cue)) return false;
  leaving = true;
  // Let the short cue sound before the source document is unloaded.
  window.setTimeout(() => location.assign(target.href), cue === "pipe" ? 215 : 115);
  return true;
}

document.addEventListener("jd:pipe-start", () => play("pipe"));
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
  if (!link || link.target || link.hasAttribute("download")) return;
  if (followWithEditionCue(link.href)) event.preventDefault();
});
window.addEventListener("pageshow", () => { leaving = false; paint(); });

const switches = [...document.querySelectorAll<HTMLButtonElement>("[data-pixel-sound]")];
function paint() {
  off = !enabled();
  for (const button of switches) button.setAttribute("aria-pressed", String(!off));
}
for (const button of switches) {
  button.addEventListener("click", () => {
    memory = off;
    try { localStorage.setItem(storeKey, memory ? "on" : "off"); } catch {}
    paint();
    if (output && context) output.gain.setValueAtTime(off ? 0 : .24, context.currentTime);
    if (!off) play("page");
  });
}
window.addEventListener("storage", (event) => { if (event.key === storeKey) paint(); });
paint();
