// The music of the Less Serious edition. By default it is the small original chiptune loop in
// pixel-chiptune.ts. Set PLAY_FILES to true to play the CC0 "Retro Game Music Pack" by Juhani
// Junkala instead (see public/jerrys-world/music/CREDITS.txt), with a tune for each part of the site:
//   title screen: Title Screen    Work: Level 1    Blog: Level 2
//   Contact: Ending               everything else: Level 3
// If one of those tracks cannot be loaded, the chiptune loop plays instead.
//
// It is off until someone turns Music on (the choice is remembered), it pauses when the tab is
// hidden, and it carries on from where it was when you change page. Sound effects have a separate
// switch and preference.
import { startChiptune, stopChiptune } from "./pixel-chiptune";

const MUSIC_KEY = "jd:music";
const RESUME_KEY = "jd:music-resume";
/** false: the original chiptune loop. true: the recorded tracks in public/jerrys-world/music. */
const PLAY_FILES = false;
const VOLUME = 0.24;
const FADE_MS = 160;

const tracks = {
  title: "/jerrys-world/music/title.mp3",
  work: "/jerrys-world/music/level-1.mp3",
  blog: "/jerrys-world/music/level-2.mp3",
  contact: "/jerrys-world/music/ending.mp3",
  other: "/jerrys-world/music/level-3.mp3",
};

function trackForPage(): string {
  const path = location.pathname.replace(/^\/de(?=\/)/, "");
  if (/^\/jerrys-world\/?$/.test(path)) return tracks.title;
  if (/^\/jerrys-world\/work(\/|$)/.test(path)) return tracks.work;
  if (/^\/jerrys-world\/blog(\/|$)/.test(path)) return tracks.blog;
  if (/^\/jerrys-world\/contact(\/|$)/.test(path)) return tracks.contact;
  return tracks.other;
}

const stored = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const wantsMusic = () => stored(MUSIC_KEY) === "on";

let audio: HTMLAudioElement | undefined;
let playing = false;
let usingFallback = !PLAY_FILES;
let activated = false;
let fade = 0;

function remember() {
  if (!audio || !playing || usingFallback) return;
  try { sessionStorage.setItem(RESUME_KEY, JSON.stringify({ src: audio.getAttribute("src"), time: audio.currentTime, at: Date.now() })); } catch { /* ignore */ }
}

/** Where this tune was when the last page closed, if that was a moment ago and it is the same tune. */
function resumeTime(src: string): number {
  try {
    const saved = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? "null") as { src: string; time: number; at: number } | null;
    if (saved && saved.src === src && Date.now() - saved.at < 8000) return saved.time + (Date.now() - saved.at) / 1000;
  } catch { /* start from the top */ }
  return 0;
}

function start() {
  if (playing) return;
  playing = true;
  document.documentElement.dataset.music = "on";
  if (usingFallback) { startChiptune(); return; }
  const src = trackForPage();
  if (!audio) {
    audio = new Audio();
    audio.loop = true;
    audio.preload = "auto";
    audio.addEventListener("error", () => {
      // The file could not be loaded or decoded: use the synthesized loop for the rest of the visit.
      usingFallback = true;
      if (playing) startChiptune();
    });
  }
  window.clearInterval(fade);
  audio.volume = VOLUME;
  if (audio.getAttribute("src") !== src) {
    audio.src = src;
    const at = resumeTime(src);
    if (at > 0) audio.addEventListener("loadedmetadata", () => { audio!.currentTime = at % (audio!.duration || Infinity); }, { once: true });
  }
  void audio.play().catch(() => { /* blocked until a gesture; sync() tries again on the next one */ });
}

function stop() {
  if (!playing) return;
  remember();
  playing = false;
  delete document.documentElement.dataset.music;
  if (usingFallback) { stopChiptune(); return; }
  const track = audio;
  if (!track) return;
  // A quick fade, so stopping never clicks.
  window.clearInterval(fade);
  const steps = 8;
  let i = 0;
  fade = window.setInterval(() => {
    i += 1;
    track.volume = Math.max(0, VOLUME * (1 - i / steps));
    if (i >= steps) { window.clearInterval(fade); track.pause(); track.volume = VOLUME; }
  }, FADE_MS / steps);
}

function sync() {
  const should = wantsMusic() && !document.hidden && activated;
  if (should) start(); else stop();
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-pixel-music]")) {
    button.setAttribute("aria-pressed", String(wantsMusic()));
  }
}

// Browsers only allow sound after a gesture, so a saved "Music on" waits for the first one.
function arm() {
  if (activated) return;
  const wake = () => { activated = true; sync(); };
  if (navigator.userActivation?.hasBeenActive) { wake(); return; }
  for (const type of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(type, wake, { once: true, capture: true });
}

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-pixel-music]")) {
  button.addEventListener("click", () => {
    try { localStorage.setItem(MUSIC_KEY, wantsMusic() ? "off" : "on"); } catch { /* ignore */ }
    activated = true;
    sync();
  });
}
window.addEventListener("storage", (event) => { if (event.key === MUSIC_KEY) sync(); });
document.addEventListener("visibilitychange", sync);
window.addEventListener("pagehide", remember);
window.addEventListener("pageshow", sync);
arm();
sync();
