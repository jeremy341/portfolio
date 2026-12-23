// The 404 of Jerry's World: a Yoshi platformer set in the home screen itself. The sky, clouds, hills,
// bushes, pipes and brick ground are the same pictures at the same sizes as the title screen. Yoshi,
// the Goombas, the Koopas and the egg are Super Mario World's own sprites (tools/make-smw-atlas.mjs
// packs them into the runtime atlas in public/jerrys-world/smw/), at the game's own
// proportions: Yoshi is a head tile on a body tile, two ground tiles tall. If the atlas is missing the
// game never starts and the ordinary 404 page stays as it is.
// He runs, sticks his tongue out to eat enemies (each one becomes an egg that follows him) and throws
// the eggs. The level scrolls for several screens up to a flag.
// Everything is measured in "units": one unit is one pixel of the 16 x 16 ground tile.
import glyphData from "../../tools/pixel-font-glyphs.json";
import { cue } from "./pixel-sound";
import "../styles/pixel-game.css";

const glyphs = glyphData as Record<string, number[]>;

const T = 16; // a tile, in units
const COLS = 160;
const ROWS = 14;
const GROUND_ROW = 12; // the first of the two ground rows
const SOLID = "#B?USp";

const german = /^\/de(?:\/|$)/.test(location.pathname);
const home = german ? "/de/jerrys-world/" : "/jerrys-world/";

const words = german
  ? {
      home: "Jerrys Welt",
      title: "404 · Seite nicht gefunden",
      intro: "Diese Seite ist abgehauen. Hilf Yoshi, den Weg zur Flagge zu finden. Ein roter, blauer oder gelber Koopa gibt ihm Feuer, Flügel oder ein Beben.",
      start: "Start",
      startHint: "Enter drücken oder tippen",
      win: "Weg gefunden!",
      winText: "Hier geht es zurück nach Jerrys Welt.",
      back: "Zurück zu Jerrys Welt",
      again: "Nochmal spielen",
      paused: "Pause",
      resume: "Weiter",
      keys: "←/→ laufen · Leertaste springen, halten zum Flattern · X Zunge (Feuer) · Z Ei · ↓ ducken · Umschalt rennen",
      sound: ["Ton an", "Ton aus"],
      coins: "MÜNZEN",
      eggs: "EIER",
      tries: "VERSUCH",
      sign: "SEITE NICHT GEFUNDEN",
      region: "Yoshi-Spiel",
      canvas: "Ein kleines Yoshi-Jump-and-Run. Mit der Tastatur spielen, oder über den Link oben zurück nach Jerrys Welt.",
      left: "Links", right: "Rechts", jump: "Springen", tongue: "Zunge", egg: "Ei",
      powers: { fire: "FEUER", wings: "FLÜGEL", quake: "BEBEN" },
    }
  : {
      home: "Jerry's World",
      title: "404 · Page not found",
      intro: "This page wandered off. Help Yoshi find the way back to the flag. A red, blue or yellow Koopa gives him fire, wings or a quake.",
      start: "Start",
      startHint: "Press Enter or tap",
      win: "You found the way!",
      winText: "Here is the way back to Jerry's World.",
      back: "Back to Jerry's World",
      again: "Play again",
      paused: "Paused",
      resume: "Resume",
      keys: "←/→ move · Space jump, hold to flutter · X tongue (fire) · Z egg · ↓ duck · Shift run",
      sound: ["Sound on", "Sound off"],
      coins: "COINS",
      eggs: "EGGS",
      tries: "TRY",
      sign: "PAGE NOT FOUND",
      region: "Yoshi game",
      canvas: "A small Yoshi platformer. Play with the keyboard, or use the link above to go back to Jerry's World.",
      left: "Left", right: "Right", jump: "Jump", tongue: "Tongue", egg: "Egg",
      powers: { fire: "FIRE", wings: "WINGS", quake: "QUAKE" },
    };

// ---------------------------------------------------------------------------------------------
// The level, drawn in tiles. Rows count from the top; the ground is the last two.
// ---------------------------------------------------------------------------------------------
const grid: string[][] = Array.from({ length: ROWS }, () => Array<string>(COLS).fill("."));
const put = (c: number, r: number, ch: string) => { if (grid[r]?.[c] !== undefined) grid[r][c] = ch; };
for (let c = 0; c < COLS; c++) { put(c, GROUND_ROW, "#"); put(c, GROUND_ROW + 1, "#"); }
const pit = (from: number, to: number) => { for (let c = from; c <= to; c++) { put(c, GROUND_ROW, "."); put(c, GROUND_ROW + 1, "."); } };
pit(38, 40);
pit(64, 67);
pit(101, 104);
pit(127, 130);
const BLOCK_ROW = GROUND_ROW - 4; // blocks float three tiles above the ground, so Yoshi walks under them
for (const [c, ch] of [[12, "?"], [13, "B"], [14, "?"], [15, "B"], [16, "?"]] as const) put(c, BLOCK_ROW, ch);
for (let c = 44; c <= 48; c++) put(c, BLOCK_ROW, "B");
put(46, BLOCK_ROW, "?");
for (const [c, ch] of [[71, "B"], [72, "?"], [73, "B"], [74, "?"], [75, "B"]] as const) put(c, BLOCK_ROW, ch);
put(58, BLOCK_ROW - 2, "?");
for (const [c, ch] of [[108, "?"], [109, "B"], [110, "?"], [111, "B"], [112, "?"]] as const) put(c, BLOCK_ROW, ch);
for (let c = 135; c <= 139; c++) put(c, BLOCK_ROW, "B");
put(137, BLOCK_ROW, "?");
put(145, BLOCK_ROW - 2, "?");
// pipes: left column and height in tiles
const pipes = [{ c: 26, h: 2, plant: false }, { c: 52, h: 3, plant: true }, { c: 80, h: 2, plant: true }, { c: 119, h: 3, plant: true }, { c: 142, h: 2, plant: false }];
for (const p of pipes) for (let r = GROUND_ROW - p.h; r < GROUND_ROW; r++) { put(p.c, r, "p"); put(p.c + 1, r, "p"); }
// A staircase gives the longer final stretch a clear finish.
for (let i = 0; i < 4; i++) for (let r = GROUND_ROW - 1 - i; r < GROUND_ROW; r++) put(148 + i, r, "B");
const POLE_X = 155 * T + 7;
const POLE_TOP = (GROUND_ROW - 8) * T;

type Colour = "green" | "red" | "yellow" | "blue";
// Koopas by colour: green gives only an egg, red gives fire, blue wings, yellow a quake
// What the lucky blocks hold, by "column,row". A block that is not listed gives one coin. A number is how many
// coins a brick gives before it is spent.
type Prize = "flower" | "feather" | "egg" | number;
const prizes: Record<string, Prize> = {
  "13,8": 4, "14,8": "flower", "16,8": "egg",
  "46,8": "feather", "58,6": "egg",
  "72,8": "flower", "74,8": "egg",
  "109,8": 4, "110,8": "flower", "112,8": "egg",
  "137,8": "feather", "145,6": "egg",
};
const spawns: { kind: "walker" | "turtle" | "rex" | "bomb"; c: number; colour?: Colour }[] = [
  { kind: "walker", c: 21 }, { kind: "turtle", c: 24, colour: "red" }, { kind: "rex", c: 31 }, { kind: "walker", c: 34 },
  { kind: "turtle", c: 43 }, { kind: "turtle", c: 47, colour: "yellow" }, { kind: "bomb", c: 49 },
  { kind: "walker", c: 57 }, { kind: "walker", c: 60 }, { kind: "turtle", c: 62, colour: "blue" },
  { kind: "turtle", c: 69 }, { kind: "rex", c: 73 }, { kind: "walker", c: 77 }, { kind: "bomb", c: 82 },
  { kind: "walker", c: 93 }, { kind: "turtle", c: 97, colour: "yellow" }, { kind: "rex", c: 108 },
  { kind: "turtle", c: 115, colour: "blue" }, { kind: "bomb", c: 123 }, { kind: "walker", c: 134 },
  { kind: "turtle", c: 138 }, { kind: "rex", c: 145 },
];
const coinSpots: [number, number][] = [
  [7, 10], [8, 10], [9, 10], [12, 7], [14, 7], [16, 7],
  [38, 9], [39, 9], [40, 9], [44, 7], [45, 7], [46, 7], [47, 7], [48, 7],
  [55, 8], [56, 8], [64, 9], [65, 9], [66, 9], [67, 9],
  [72, 7], [74, 7], [88, 7], [89, 6], [101, 9], [102, 9], [103, 9], [104, 9],
  [108, 7], [110, 7], [112, 7], [127, 9], [128, 9], [129, 9], [130, 9], [137, 7], [145, 7], [151, 8], [152, 7],
];
const bushes: [number, "bush" | "bushSmall"][] = [[60, "bush"], [210, "bushSmall"], [340, "bush"], [530, "bushSmall"], [700, "bush"], [900, "bushSmall"], [1050, "bush"], [1230, "bushSmall"], [1400, "bush"], [1600, "bushSmall"], [1820, "bush"], [2050, "bushSmall"], [2300, "bush"]];
const clouds: [number, number, "cloudBig" | "cloudWide" | "cloudSmall" | "cloudTiny" | "cloudHuge"][] = [
  [30, 30, "cloudBig"], [150, 78, "cloudSmall"], [260, 22, "cloudWide"], [400, 66, "cloudTiny"], [520, 34, "cloudHuge"],
  [680, 70, "cloudSmall"], [800, 26, "cloudBig"], [940, 84, "cloudWide"], [1120, 40, "cloudHuge"],
  [1320, 72, "cloudTiny"], [1540, 24, "cloudWide"], [1740, 66, "cloudSmall"], [1940, 34, "cloudBig"],
  [2160, 78, "cloudWide"], [2360, 28, "cloudHuge"],
];

// ---------------------------------------------------------------------------------------------
// Pictures
// ---------------------------------------------------------------------------------------------
const files = {
  smw: "/jerrys-world/smw/atlas.png", // Yoshi, Mario, the enemies, the egg, his fire and wings
  flag: "/jerrys-world/game/flag.png",
  ground: "/jerrys-world/levels/ground.png",
  brick: "/jerrys-world/scene/block-brick.png",
  lip: "/jerrys-world/scene/pipe-lip.png",
  shaft: "/jerrys-world/scene/pipe-shaft.png",
  hill: "/jerrys-world/scene/hill-big.png",
  hillSmall: "/jerrys-world/scene/hill-small.png",
  bush: "/jerrys-world/scene/bush-big.png",
  bushSmall: "/jerrys-world/scene/bush-small.png",
  cloudBig: "/jerrys-world/scene/cloud-big.png",
  cloudWide: "/jerrys-world/scene/cloud-wide.png",
  cloudSmall: "/jerrys-world/scene/cloud-small.png",
  cloudTiny: "/jerrys-world/scene/cloud-tiny.png",
  cloudHuge: "/jerrys-world/scene/cloud-huge.png",
};
type Art = Record<keyof typeof files, HTMLImageElement>;
interface Frame { x: number; y: number; w: number; h: number; feet?: number; ox?: number; oy?: number }
let frames: Record<string, Frame> = {};

/** All the pictures, or null when the Super Mario World atlas is not there. */
async function load(): Promise<Art | null> {
  const art = {} as Art;
  await Promise.all(
    (Object.entries(files) as [keyof typeof files, string][]).map(
      ([name, src]) =>
        new Promise<void>((done) => {
          const image = new Image();
          image.onload = () => done();
          image.onerror = () => done();
          image.src = src;
          art[name] = image;
        }),
    ),
  );
  try {
    const reply = await fetch("/jerrys-world/smw/atlas.json");
    if (!reply.ok || !art.smw.naturalWidth) return null;
    frames = await reply.json();
  } catch {
    return null;
  }
  return art;
}

// ---------------------------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------------------------
type Key = "left" | "right" | "down" | "jump" | "run" | "tongue" | "egg";
const input: Record<Key, boolean> & { jumpPressed: boolean; tonguePressed: boolean; eggPressed: boolean } = {
  left: false, right: false, down: false, jump: false, run: false, tongue: false, egg: false,
  jumpPressed: false, tonguePressed: false, eggPressed: false,
};
const keyMap: Record<string, Key> = {
  ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowDown: "down", KeyS: "down",
  Space: "jump", ArrowUp: "jump", KeyW: "jump", ShiftLeft: "run", ShiftRight: "run",
  KeyX: "tongue", KeyK: "tongue", KeyZ: "egg", KeyJ: "egg",
};
function press(key: Key) {
  if (!input[key]) {
    if (key === "jump") input.jumpPressed = true;
    if (key === "tongue") input.tonguePressed = true;
    if (key === "egg") input.eggPressed = true;
  }
  input[key] = true;
}
function release(key: Key) { input[key] = false; }

// ---------------------------------------------------------------------------------------------
// Bodies and tiles
// ---------------------------------------------------------------------------------------------
interface Body { x: number; y: number; w: number; h: number; vx: number; vy: number; ground: boolean }
interface Enemy extends Body {
  kind: "walker" | "turtle" | "shell" | "rex" | "bomb" | "plant";
  state: "walk" | "idle" | "slide" | "squash" | "dead" | "held" | "fuse";
  dir: -1 | 1;
  timer: number;
  anim: number;
  grace: number;
  awake: boolean;
  colour: Colour;
  half: boolean; // Rex after the first stomp
  fuse: number; // Bob-omb: ticks until it goes off
  pipeTop: number; // Piranha Plant: where its pipe ends
  cycle: number; // Piranha Plant: where it is in coming and going
}
interface Item extends Body { kind: "flower" | "feather" | "egg"; rise: number; t: number }
interface Fire { x: number; y: number; vx: number; vy: number; t: number; dir: -1 | 1 }
type Power = { kind: "fire" | "wings" | "quake"; charges: number; t: number };
interface Egg { x: number; y: number; vx: number; vy: number; bounces: number; spin: number }
interface Pop { x: number; y: number; vx: number; vy: number; t: number; kind: "coin" | "spark"; colour?: string }
interface Tongue { len: number; dir: -1 | 1; state: "out" | "in"; held: Enemy | null }
interface Player extends Body {
  facing: -1 | 1; duck: boolean; flutter: number; wingT: number; fluttering: boolean; tongue: Tongue | null;
  throwT: number; dead: boolean; anim: number; coyote: number; stride: number; landT: number; chew: number; turnT: number;
  ate: Colour | null; spitLeft: number; spitT: number;
}

const tileAt = (c: number, r: number) => (c < 0 || c >= COLS ? "S" : r < 0 || r >= ROWS ? "." : grid[r][c]);
const solidAt = (c: number, r: number) => SOLID.includes(tileAt(c, r));
function blocked(x: number, y: number, w: number, h: number) {
  const c0 = Math.floor(x / T), c1 = Math.floor((x + w - 0.001) / T);
  const r0 = Math.floor(y / T), r1 = Math.floor((y + h - 0.001) / T);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solidAt(c, r)) return true;
  return false;
}
function moveX(b: Body, dx: number) {
  let left = Math.abs(dx);
  const s = Math.sign(dx);
  while (left > 0) {
    const step = Math.min(1, left);
    b.x += s * step;
    if (blocked(b.x, b.y, b.w, b.h)) { b.x -= s * step; return true; }
    left -= step;
  }
  return false;
}
/** Moves up or down. Returns the tile that was hit from below (to bump it), if any. */
function moveY(b: Body, dy: number): { hit: boolean; bump?: [number, number] } {
  let left = Math.abs(dy);
  const s = Math.sign(dy);
  b.ground = false;
  while (left > 0) {
    const step = Math.min(1, left);
    b.y += s * step;
    if (blocked(b.x, b.y, b.w, b.h)) {
      const headY = b.y; // where his head is now: inside the block
      b.y -= s * step;
      b.vy = 0;
      if (s > 0) { b.ground = true; return { hit: true }; }
      // head hit: the tile above with the most overlap gets the bump
      const row = Math.floor(headY / T);
      let best = -1, bestOverlap = 0;
      for (let c = Math.floor(b.x / T); c <= Math.floor((b.x + b.w - 0.001) / T); c++) {
        if (!solidAt(c, row)) continue;
        const overlap = Math.min(b.x + b.w, (c + 1) * T) - Math.max(b.x, c * T);
        if (overlap > bestOverlap) { bestOverlap = overlap; best = c; }
      }
      return { hit: true, bump: best >= 0 ? [best, row] : undefined };
    }
    left -= step;
  }
  return { hit: false };
}
const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------------------------------------------------------------------------------------------
// Scale: the same sizes as the home screen (see pixel-sky.css), so the pictures match it exactly.
//   u  screen pixels per unit of the scenery   yu  per pixel of Yoshi   eu  per pixel of the enemies and clouds
// ---------------------------------------------------------------------------------------------
interface Scale { u: number; yu: number; eu: number }
function scaleFor(width: number, height: number): Scale {
  const u = width < 760 || height <= 600 ? 2 : width < 1400 || height < 860 ? 3 : width < 1800 ? 4 : width < 2560 || height < 1200 ? 5 : 6;
  return { u, yu: u, eu: u };
}

// ---------------------------------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------------------------------
interface World {
  state: "title" | "play" | "paused" | "dead" | "win";
  tick: number;
  cam: number;
  yoshi: Player;
  enemies: Enemy[];
  eggs: Egg[];
  items: Item[];
  blockLeft: Record<string, number>;
  fires: Fire[];
  power: Power | null;
  shake: number;
  coins: { x: number; y: number; taken: boolean }[];
  pops: Pop[];
  bumps: { c: number; r: number; t: number }[];
  carried: number;
  collected: number;
  trail: { x: number; y: number }[];
  tries: number;
  timer: number;
  flagY: number;
  winT: number;
}

// Yoshi's body, in units: his sprite is 16 x 32 (head over body), his hitbox a bit smaller.
// Ducking cuts rows 3 to 7 out of his body picture (5 rows) and sinks the head by the same amount.
const YOSHI_W = 12, STAND_H = 30, DUCK_H = 25;
const DUCK_CUT = { from: 3, to: 8 };

export function start() {
  if (document.querySelector(".yg")) return;
  void load().then((art) => { if (art) mount(art); });
}

function mount(art: Art) {
  const root = document.createElement("div");
  root.className = "yg";
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", words.region);
  root.innerHTML = `
    <div class="yg-bar">
      <a class="yg-home" href="${home}">${words.home}</a>
      <span class="yg-title">${words.title}</span>
      <button type="button" class="yg-sound" aria-pressed="false"></button>
    </div>
    <div class="yg-stage">
      <canvas class="yg-canvas" role="img" aria-label="${words.canvas}"></canvas>
      <div class="yg-panel" data-panel="title">
        <p class="yg-big">404</p>
        <p class="yg-copy">${words.intro}</p>
        <button type="button" class="yg-button" data-action="start">${words.start}</button>
        <p class="yg-small">${words.startHint}</p>
      </div>
      <div class="yg-panel" data-panel="paused" hidden>
        <p class="yg-big">${words.paused}</p>
        <button type="button" class="yg-button" data-action="resume">${words.resume}</button>
      </div>
      <div class="yg-panel" data-panel="win" hidden>
        <p class="yg-big">${words.win}</p>
        <p class="yg-copy">${words.winText}</p>
        <a class="yg-button" href="${home}">${words.back}</a>
        <button type="button" class="yg-button yg-quiet" data-action="again">${words.again}</button>
      </div>
    </div>
    <p class="yg-keys">${words.keys}</p>
    <div class="yg-touch" aria-hidden="true">
      <div class="yg-pad">
        <button type="button" data-key="left" aria-label="${words.left}">◀</button>
        <button type="button" data-key="right" aria-label="${words.right}">▶</button>
      </div>
      <div class="yg-actions">
        <button type="button" data-key="egg" aria-label="${words.egg}">${words.egg}</button>
        <button type="button" data-key="tongue" aria-label="${words.tongue}">${words.tongue}</button>
        <button type="button" data-key="jump" aria-label="${words.jump}">${words.jump}</button>
      </div>
    </div>`;
  document.body.append(root);
  const fallback = document.querySelector<HTMLElement>(".world-404");
  if (fallback) fallback.inert = true;
  document.documentElement.classList.add("yg-open");

  const canvas = root.querySelector<HTMLCanvasElement>(".yg-canvas")!;
  const stage = root.querySelector<HTMLElement>(".yg-stage")!;
  const ctx = canvas.getContext("2d")!;
  const panels = {
    title: root.querySelector<HTMLElement>('[data-panel="title"]')!,
    paused: root.querySelector<HTMLElement>('[data-panel="paused"]')!,
    win: root.querySelector<HTMLElement>('[data-panel="win"]')!,
  };

  // --- the canvas fills the stage; one canvas pixel is one screen pixel, and every picture is drawn
  // at a whole-number size, exactly as the home screen draws them
  let S = scaleFor(stage.clientWidth, stage.clientHeight);
  let viewW = 0; // the visible world, in units
  let offsetY = 0; // lifts the level so the ground sits on the bottom edge
  let G: World;
  const standH = () => STAND_H;
  const duckH = () => DUCK_H;

  function fit() {
    const w = Math.max(1, Math.floor(stage.clientWidth));
    const h = Math.max(1, Math.floor(stage.clientHeight));
    const next = scaleFor(w, h);
    const changed = next.u !== S.u || next.yu !== S.yu || next.eu !== S.eu;
    S = next;
    canvas.width = w;
    canvas.height = h;
    ctx.imageSmoothingEnabled = false;
    viewW = w / S.u;
    offsetY = h / S.u - ROWS * T;
    // the bodies are sized for the picture size, so a new size means a fresh start
    if (changed && G && G.state !== "title") reset(G.tries);
  }

  // --- sound switch (the same preference the rest of Jerry's World uses)
  const soundButton = root.querySelector<HTMLButtonElement>(".yg-sound")!;
  const soundOn = () => { try { return localStorage.getItem("jd:sound") !== "off"; } catch { return true; } };
  const paintSound = () => { const on = soundOn(); soundButton.textContent = on ? words.sound[0] : words.sound[1]; soundButton.setAttribute("aria-pressed", String(on)); };
  soundButton.addEventListener("click", () => { try { localStorage.setItem("jd:sound", soundOn() ? "off" : "on"); } catch { /* the switch just does nothing */ } paintSound(); });
  paintSound();

  // --- bodies sized from the scale
  const player = (): Player => ({
    x: 3 * T, y: GROUND_ROW * T - standH() - 1, w: YOSHI_W, h: standH(), vx: 0, vy: 0, ground: false, facing: 1, duck: false,
    flutter: 70, wingT: 140, fluttering: false, tongue: null, throwT: 0, dead: false, anim: 0, coyote: 0, stride: 0, landT: 0, chew: 0, turnT: 0, ate: null, spitLeft: 0, spitT: 0,
  });
  // a Goomba is one tile, a Koopa a tile and a half to two tiles tall, like Yoshi next to them
  const sizes = { walker: [13, 14], turtle: [12, 26], rex: [14, 30], bomb: [12, 14] } as const;
  const makeEnemy = (kind: "walker" | "turtle" | "rex" | "bomb", c: number, colour: Colour = "green"): Enemy => {
    const [w, h] = sizes[kind];
    return {
      kind, state: "walk", dir: -1, timer: 0, anim: 0, grace: 0, awake: false, colour, half: false, fuse: 0, pipeTop: 0, cycle: 0,
      x: c * T + 2, y: GROUND_ROW * T - h, w, h, vx: 0, vy: 0, ground: false,
    };
  };
  // a Piranha Plant lives in a pipe: its box is as tall as the part that shows
  const makePlant = (pipe: { c: number; h: number }): Enemy => ({
    kind: "plant", state: "walk", dir: -1, timer: 0, anim: 0, grace: 0, awake: true, colour: "green", half: false, fuse: 0,
    pipeTop: (GROUND_ROW - pipe.h) * T, cycle: Math.floor(Math.random() * 200),
    x: pipe.c * T + 10, y: (GROUND_ROW - pipe.h) * T, w: 12, h: 0, vx: 0, vy: 0, ground: true,
  });
  function reset(tries: number) {
    // put the question blocks back
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] === "U") grid[r][c] = typeof prizes[`${c},${r}`] === "number" ? "B" : "?";
    G = {
      state: "play", tick: 0, cam: 0, yoshi: player(),
      enemies: [...spawns.map((s) => makeEnemy(s.kind, s.c, s.colour)), ...pipes.filter((p) => p.plant).map(makePlant)],
      eggs: [], items: [], blockLeft: {}, fires: [], power: null, shake: 0, coins: coinSpots.map(([c, r]) => ({ x: c * T + 3, y: r * T, taken: false })),
      pops: [], bumps: [], carried: 0, collected: 0, trail: [], tries, timer: 0, flagY: POLE_TOP + 4, winT: 0,
    };
    for (const key of Object.keys(input) as (keyof typeof input)[]) input[key] = false;
  }
  reset(1);
  G!.state = "title";
  new ResizeObserver(fit).observe(stage);
  fit();

  const hide = () => { for (const panel of Object.values(panels)) panel.hidden = true; };
  function begin() { hide(); reset(G.tries); cue("confirm"); }
  function pause() { if (G.state !== "play") return; G.state = "paused"; hide(); panels.paused.hidden = false; panels.paused.querySelector<HTMLElement>("button")?.focus(); }
  function resume() { if (G.state !== "paused") return; G.state = "play"; hide(); }
  root.querySelector('[data-action="start"]')!.addEventListener("click", begin);
  root.querySelector('[data-action="resume"]')!.addEventListener("click", resume);
  root.querySelector('[data-action="again"]')!.addEventListener("click", () => { hide(); reset(1); });
  panels.title.querySelector<HTMLElement>("button")?.focus();

  // --- keys and touch
  function typing(target: EventTarget | null) { return target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName); }
  window.addEventListener("keydown", (event) => {
    if (typing(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === "Escape" || event.code === "KeyP") { if (G.state === "play") pause(); else if (G.state === "paused") resume(); return; }
    // Let Enter activate a focused link or button instead of starting or resuming behind it.
    if (event.code === "Enter" && event.target instanceof Element && event.target.closest("a[href], button:not([data-key])")) return;
    if (event.code === "Enter" && G.state === "title") { event.preventDefault(); begin(); return; }
    if (event.code === "Enter" && G.state === "paused") { event.preventDefault(); resume(); return; }
    const key = keyMap[event.code];
    if (!key) return;
    if (document.activeElement instanceof HTMLButtonElement && event.code === "Space" && G.state !== "play") return;
    event.preventDefault();
    if (G.state === "play" && !event.repeat) press(key);
    else if (G.state === "play") input[key] = true;
  }, { capture: true });
  window.addEventListener("keyup", (event) => { const key = keyMap[event.code]; if (key) release(key); }, { capture: true });
  window.addEventListener("blur", () => { for (const code of Object.keys(keyMap)) release(keyMap[code]); pause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  for (const button of root.querySelectorAll<HTMLButtonElement>("[data-key]")) {
    const key = button.dataset.key as Key;
    button.addEventListener("pointerdown", (event) => { event.preventDefault(); button.setPointerCapture(event.pointerId); if (G.state === "title") begin(); else press(key); button.classList.add("on"); });
    const up = () => { release(key); button.classList.remove("on"); };
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("lostpointercapture", up);
  }

  // --- helpers
  const pop = (x: number, y: number, kind: Pop["kind"], colour?: string, vx = 0, vy = -2) => G.pops.push({ x, y, vx, vy, t: 0, kind, colour });
  const burst = (x: number, y: number, colour: string) => { for (const [vx, vy] of [[-1.2, -2], [1.2, -2], [-0.7, -1], [0.7, -1]]) pop(x, y, "spark", colour, vx, vy); };
  const coinGet = (x: number, y: number) => { G.collected++; cue("coin"); pop(x, y, "coin"); };
  function bumpTile(c: number, r: number) {
    const ch = tileAt(c, r);
    const prize = prizes[`${c},${r}`];
    if (ch === "?") {
      grid[r][c] = "U"; G.bumps.push({ c, r, t: 0 });
      if (typeof prize === "string") { spawnItem(prize, c, r); cue("bump"); } else coinGet(c * T + 3, r * T - 18);
    } else if (ch === "B") {
      G.bumps.push({ c, r, t: 0 });
      if (typeof prize === "number") {
        // a brick with coins in it gives one for every hit until it is spent
        const left = (G.blockLeft[`${c},${r}`] ?? prize) - 1;
        G.blockLeft[`${c},${r}`] = left;
        coinGet(c * T + 3, r * T - 18);
        if (left <= 0) grid[r][c] = "U";
      } else cue("bump");
    }
    for (const en of G.enemies) if (en.ground && Math.abs(en.x + en.w / 2 - (c * T + T / 2)) < T && Math.abs(en.y + en.h - r * T) < 2) kill(en, c * T + 8 > en.x + en.w / 2 ? -1 : 1);
  }
  /** A prize comes up out of the block (behind it, so the block hides the start) and then lies on top. */
  function spawnItem(kind: Item["kind"], c: number, r: number) {
    G.items.push({ kind, x: c * T + 1, y: r * T, w: 14, h: 14, vx: 0, vy: 0, ground: false, rise: 0, t: 0 });
    cue("confirm");
  }
  function updateItems() {
    const y = G.yoshi;
    for (const it of G.items) {
      it.t++;
      if (it.rise < 14) { it.rise++; it.y -= 1; continue; }
      // a Feather drifts down side to side, the others just fall
      it.vy = Math.min(it.vy + (it.kind === "feather" ? 0.05 : 0.3), it.kind === "feather" ? 0.5 : 5);
      if (it.kind === "feather") moveX(it, Math.sin(it.t / 12) * 0.7);
      moveY(it, it.vy);
      if (!y.dead && it.rise >= 14 && overlap(y, it)) {
        if (it.kind === "flower") givePower("red");
        else if (it.kind === "feather") givePower("blue");
        else { if (G.carried < 5) G.carried++; cue("confirm"); burst(it.x + 7, it.y, "#ffffff"); }
        it.t = -1;
      }
    }
    G.items = G.items.filter((it) => it.t >= 0 && it.y < ROWS * T + 40);
  }
  function kill(en: Enemy, dir: number) {
    if (en.state === "dead" || (en.state === "squash" && en.timer <= 0)) return;
    if (en.kind === "bomb") { explode(en); return; }
    en.state = "dead"; en.vy = -3.2; en.vx = dir * 0.9; cue("stomp");
    burst(en.x + en.w / 2, en.y + en.h / 2, "#ffffff");
  }
  /** A Bob-omb goes off: it takes whatever is close with it, Yoshi included. */
  function explode(en: Enemy) {
    if (en.state === "squash" && en.timer <= 0) return;
    en.state = "squash"; en.timer = 0;
    const cx = en.x + en.w / 2, cy = en.y + en.h / 2;
    cue("kick"); G.shake = 16;
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; pop(cx, cy, "spark", i % 2 ? "#fcd34d" : "#f2483b", Math.cos(a) * 2.2, Math.sin(a) * 2.2 - 0.6); }
    for (const o of G.enemies) {
      if (o === en || o.state === "dead" || o.state === "held" || (o.state === "squash" && o.timer <= 0)) continue;
      if (Math.hypot(o.x + o.w / 2 - cx, o.y + o.h / 2 - cy) < 34) { if (o.kind === "bomb") explode(o); else kill(o, o.x > cx ? 1 : -1); }
    }
    const y = G.yoshi;
    if (!y.dead && G.state === "play" && Math.hypot(y.x + y.w / 2 - cx, y.y + y.h / 2 - cy) < 30) die();
  }
  /** The shell he ate gives him a power for a while: red fire, blue wings, yellow a quake. */
  function givePower(colour: Colour) {
    if (colour === "red") G.power = { kind: "fire", charges: 3, t: 1800 };
    else if (colour === "blue") G.power = { kind: "wings", charges: 0, t: 1500 };
    else if (colour === "yellow") G.power = { kind: "quake", charges: 3, t: 1800 };
    else return;
    cue("win");
    burst(G.yoshi.x + G.yoshi.w / 2, G.yoshi.y, colour === "red" ? "#f2483b" : colour === "blue" ? "#8ab4ff" : "#fcd34d");
  }
  /** Landing hard with the yellow shell shakes the ground and knocks over everything standing on it. */
  function quake() {
    const power = G.power;
    if (!power || power.kind !== "quake") return;
    power.charges--; G.shake = 22; cue("stomp");
    const y = G.yoshi;
    for (const en of G.enemies) {
      if (en.state === "dead" || en.state === "held" || (en.state === "squash" && en.timer <= 0)) continue;
      if (en.x + en.w < G.cam - 8 || en.x > G.cam + viewW + 8) continue;
      kill(en, en.x > y.x ? 1 : -1);
    }
    for (let i = -3; i <= 3; i++) pop(y.x + y.w / 2 + i * 7, y.y + y.h - 2, "spark", "#d9b96b", i * 0.4, -1.2);
    if (power.charges <= 0) G.power = null;
  }
  function die() {
    const y = G.yoshi;
    if (y.dead) return;
    y.dead = true; y.vy = -6; y.vx = 0; y.tongue = null; G.state = "dead"; G.timer = 0; cue("die");
  }
  /**
   * Which head and body tile Yoshi is made of right now, and where they go. His sprites look left; the
   * head hangs `neck` units further forward when he stretches for the tongue. A body that is shorter
   * than its tile (a crouch) sits lower, so his feet always meet the ground.
   */
  function pose() {
    const y = G.yoshi;
    // Only body tiles 0 and 4 are seen from the side like the head (the others are front views for a
    // rider), so he stands on 0 and steps, jumps and kicks on 4.
    // The head tile is drawn 8 units further forward than the body tile, so he leans out over his feet
    // and the neck runs diagonally down into the chest. (The tiles are cut apart on the sheet; this is
    // the offset at which they read as one Yoshi.)
    const crouch = y.duck && !y.dead ? DUCK_CUT.to - DUCK_CUT.from : 0; // a ducking Yoshi keeps his head down whatever he does
    let head = 1, body = 0, neck = 8, sink = crouch;
    if (y.dead) { head = 3; body = 4; }
    else if (y.tongue) head = 2;
    else if (y.duck) { /* the head sinks with the body */ }
    else if (!y.ground) {
      if (y.fluttering) { head = 3; body = Math.floor(y.anim / 4) % 2 ? 0 : 4; }
      else if (y.vy < 0) { head = 3; body = 4; }
      else { body = 4; neck = 9; } // falling
    } else if (y.chew > 0) head = Math.floor(y.chew / 6) % 2 ? 0 : 1;
    else if (y.throwT > 0 || y.spitLeft > 0) head = 2;
    else if (Math.abs(y.vx) > 0.2) {
      const step = Math.floor(y.stride / (Math.abs(y.vx) > 2 ? 5 : 6)) % 2;
      body = step ? 4 : 0;
      sink = step; // his head dips a pixel on each step
    }
    // fine-tuned by eye, pose by pose: the heads that look at the screen sit a little further back,
    // the open-mouthed one (throwing and the tongue) a little further forward
    if (head === 0 || head === 5) neck -= 1;
    if (head === 2) neck += 1;
    const bodyBottom = y.y + y.h + 1 + (16 - (frames[`body${body}`].feet ?? 16));
    const headTop = bodyBottom - 32 + sink;
    const cx = y.x + y.w / 2;
    // Mario on his back: he cheers at the flag, looks round when Yoshi turns, and puts out his arm for the tongue and eggs
    const rider = G.state === "win" ? "marioWin"
      : y.dead ? "marioIdle"
      : y.tongue ? (y.tongue.len < 20 ? "marioEat1" : "marioEat2")
      : y.throwT > 0 || y.spitLeft > 0 ? "marioEat2"
      : y.turnT > 0 ? "marioTurn"
      : "marioIdle";
    return { head, body, neck, rider, ducking: y.duck && !y.dead, bodyBottom, headTop, cx, mouth: { x: cx + y.facing * (7 + neck), y: headTop + 9 } };
  }
  const mouth = () => pose().mouth;

  // --- Yoshi
  function updateYoshi() {
    const y = G.yoshi;
    y.anim++;
    if (G.state === "dead") { y.vy = Math.min(y.vy + 0.3, 7); y.y += y.vy; return; }

    // ducking: shrinks the body, keeps the feet where they are
    const wantDuck = input.down && y.ground;
    const drop = standH() - duckH();
    if (wantDuck && !y.duck) { y.duck = true; y.h = duckH(); y.y += drop; }
    else if (!wantDuck && y.duck && !blocked(y.x, y.y - drop, y.w, standH())) { y.duck = false; y.y -= drop; y.h = standH(); }

    // walking and running
    let dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (y.duck || y.tongue) dir = 0;
    if (dir && dir !== y.facing) y.turnT = 7; // Mario looks round when Yoshi turns
    if (y.turnT > 0) y.turnT--;
    if (dir) y.facing = dir as -1 | 1;
    const top = input.run ? 2.4 : 1.7;
    const accel = y.ground ? 0.14 : 0.09;
    const target = dir * top;
    if (y.vx < target) y.vx = Math.min(target, y.vx + accel * (y.vx < 0 ? 2.2 : 1));
    else if (y.vx > target) y.vx = Math.max(target, y.vx - (dir === 0 ? (y.ground ? 0.12 : 0.025) : accel * (dir < 0 ? 2.2 : 1)));

    // jumping, a few frames of grace after leaving a ledge
    y.coyote = y.ground ? 6 : Math.max(0, y.coyote - 1);
    if (input.jumpPressed && y.coyote > 0 && !y.duck) { y.vy = Math.abs(y.vx) > 2.1 ? -7.4 : -6.9; y.ground = false; y.coyote = 0; cue("hop"); }
    if (!input.jump && y.vy < -2.6) y.vy = -2.6;

    // power timer: it runs out, or is used up
    if (G.power) { G.power.t--; if (G.power.t <= 0 || (G.power.kind !== "wings" && G.power.charges <= 0)) G.power = null; }

    // Flutter: hold jump on the way down and he kicks once, then glides and sinks slowly for about a second.
    // Letting go of jump ends it until he lands. The blue shell's wings are a longer flutter that climbs, with a
    // limit of its own (a bit over two seconds a jump), after which he glides down.
    const airborne = !y.ground && !y.tongue;
    if (G.power?.kind === "wings" && airborne && input.jump && y.wingT > 0) {
      y.fluttering = true; y.wingT--;
      if (y.anim % 7 === 0) cue("flutter");
      // the camera never scrolls up, so he flies as high as the top of the screen and no further
      y.vy = y.y > -offsetY + 2 ? Math.max(y.vy - 0.5, -2.4) : 0.3;
    } else {
      if (y.fluttering && !(airborne && input.jump && y.flutter > 0)) { y.fluttering = false; y.flutter = 0; }
      else if (!y.fluttering && airborne && input.jump && y.vy > 0.3 && y.flutter > 0) { y.fluttering = true; y.vy = -1.6; }
      if (y.fluttering) {
        y.flutter--;
        if (y.anim % 9 === 0) cue("flutter");
        y.vy = Math.min(0.3 + 0.12 * Math.sin(y.anim / 2), y.vy + 0.36);
      } else y.vy = Math.min(y.vy + 0.36, 6.4);
    }

    moveX(y, y.vx);
    const fallSpeed = y.vy;
    const result = moveY(y, y.vy);
    if (result.hit && y.ground) {
      y.flutter = 70; y.wingT = 140; y.fluttering = false;
      if (fallSpeed > 3.2) y.landT = 6;
      if (fallSpeed > 4.4 && G.power?.kind === "quake") quake();
    }
    if (y.landT > 0) y.landT--;
    if (y.ground && Math.abs(y.vx) > 0.2) y.stride += Math.abs(y.vx); else if (y.ground) y.stride = 0;
    if (result.bump) bumpTile(result.bump[0], result.bump[1]);
    if (y.x < 0) y.x = 0;
    if (y.y > ROWS * T + 40) die();

    // the tongue
    if (input.tonguePressed && !y.tongue && y.chew === 0 && y.spitLeft === 0) {
      if (G.power?.kind === "fire" && G.power.charges > 0) { G.power.charges--; y.spitLeft = 3; y.spitT = 0; } // red shell: he spits fire instead
      else { y.tongue = { len: 0, dir: y.facing, state: "out", held: null }; cue("tongue"); }
    }
    // spitting fire: three fireballs, a few ticks apart
    if (y.spitLeft > 0) {
      if (y.spitT > 0) y.spitT--;
      else {
        y.spitLeft--; y.spitT = 6; cue("egg");
        const m = mouth();
        G.fires.push({ x: m.x + y.facing * 4, y: m.y, vx: y.facing * 3.4, vy: -0.4, t: 0, dir: y.facing });
      }
    }
    const t = y.tongue;
    if (t) {
      const m = mouth();
      const reach = 44;
      // a straight line out of his mouth; its tip is tall enough to catch a Goomba at his feet
      const tipX = () => m.x + t.dir * t.len;
      const tipY = () => m.y;
      if (t.state === "out") {
        t.len += 5;
        const tip = { x: tipX() - 4, y: tipY() - 8, w: 8, h: 18 };
        for (const en of G.enemies) if ((en.state === "walk" || en.state === "idle") && en.kind !== "bomb" && !t.held && overlap(tip, en)) { t.held = en; en.state = "held"; t.state = "in"; }
        for (const c of G.coins) if (!c.taken && overlap(tip, { x: c.x, y: c.y, w: 10, h: 16 })) { c.taken = true; coinGet(c.x, c.y - 8); }
        if (solidAt(Math.floor(tipX() / T), Math.floor(tipY() / T)) || t.len >= reach) t.state = "in";
      } else {
        t.len -= 5;
        if (t.held) { t.held.x = tipX() - t.held.w / 2; t.held.y = Math.min(tipY() - t.held.h / 2, GROUND_ROW * T - t.held.h); }
        if (t.len <= 4) {
          if (t.held) {
            // he takes it into his mouth and chews; the egg comes when he swallows
            G.enemies = G.enemies.filter((en) => en !== t.held);
            y.ate = t.held.kind === "turtle" || t.held.kind === "shell" ? t.held.colour : null;
            cue("eat");
            burst(m.x, m.y, "#fcd34d");
            y.chew = 26;
          }
          y.tongue = null;
        }
      }
    }

    // chewing: three chews, then a gulp, and the egg is laid behind him
    if (y.chew > 0) {
      y.chew--;
      if (y.chew === 0) {
        if (G.carried < 5) G.carried++;
        cue("confirm");
        if (y.ate) givePower(y.ate);
        y.ate = null;
        burst(y.x + y.w / 2 - y.facing * 10, y.y + y.h - 6, "#ffffff");
      }
    }

    // throwing an egg
    y.throwT = Math.max(0, y.throwT - 1);
    if (input.eggPressed && G.carried > 0 && y.throwT === 0 && !y.tongue && y.chew === 0) {
      G.carried--; y.throwT = 12; cue("egg");
      G.eggs.push({ x: y.x + y.w / 2 + y.facing * 8, y: y.y + y.h * 0.45, vx: y.facing * 3.4 + y.vx * 0.4, vy: -2, bounces: 0, spin: 0 });
    }

    // the flag
    if (G.state === "play" && y.x + y.w >= POLE_X && y.x <= POLE_X + 8) win();

    if ((G.tick & 1) === 0) { G.trail.push({ x: y.x + y.w / 2, y: y.y + y.h }); if (G.trail.length > 90) G.trail.shift(); }
  }

  function win() {
    const y = G.yoshi;
    G.state = "win"; G.winT = 0; y.vx = 0; y.tongue = null; y.x = POLE_X - y.w + 2; y.facing = 1; cue("win");
  }

  // --- enemies, eggs, particles
  function updateEnemies() {
    const y = G.yoshi;
    for (const en of G.enemies) {
      en.anim++;
      if (en.grace > 0) en.grace--;
      if (en.state === "held") continue;
      if (en.state === "dead") { en.vy += 0.3; en.y += en.vy; en.x += en.vx; continue; }
      if (en.state === "squash") { en.timer--; continue; }
      if (en.kind === "plant") {
        // it comes up out of its pipe, waits, goes back down, and stays down while Yoshi stands close
        en.cycle = (en.cycle + 1) % 240;
        if (en.cycle >= 100 && en.cycle < 116 && Math.abs(en.x + en.w / 2 - (y.x + y.w / 2)) < 36) en.cycle = 99;
        const c = en.cycle;
        const up = c < 100 ? 0 : c < 116 ? (c - 100) / 16 : c < 190 ? 1 : c < 206 ? 1 - (c - 190) / 16 : 0;
        en.h = Math.round(22 * up); en.y = en.pipeTop - en.h;
        if (G.state === "play" && !y.dead && en.h > 6 && overlap(y, en)) die();
        continue;
      }
      if (!en.awake) { if (en.x < G.cam + viewW + 24) en.awake = true; else continue; }
      if (en.state === "fuse") { en.fuse--; if (en.fuse <= 0) { explode(en); continue; } }
      const speed = en.state === "slide" ? 3.6 : en.state === "idle" || en.state === "fuse" ? 0 : en.kind === "turtle" ? 0.4 : en.kind === "rex" ? (en.half ? 0.9 : 0.5) : 0.5;
      en.vy = Math.min(en.vy + 0.3, 5);
      if (speed && moveX(en, en.dir * speed)) {
        en.dir = (en.dir * -1) as -1 | 1;
        if (en.state === "slide") cue("bump");
      }
      moveY(en, en.vy);
      // a sliding shell knocks over whatever it meets
      if (en.state === "slide") for (const o of G.enemies) if (o !== en && (o.state === "walk" || o.state === "idle" || o.state === "fuse") && overlap(en, o)) kill(o, en.dir);

      if (G.state !== "play" || y.dead) continue;
      if (en.state === "walk" || en.state === "idle" || en.state === "slide") {
        if (!overlap(y, en)) continue;
        const falling = y.vy > 0 && y.y + y.h - en.y < Math.max(9, en.h * 0.6);
        if (en.kind === "shell" && en.state === "idle") {
          const dir = (en.x + en.w / 2 > y.x + y.w / 2 ? 1 : -1) as -1 | 1;
          en.state = "slide"; en.dir = dir; en.grace = 14; cue("kick");
          if (falling) y.vy = -3.8;
        } else if (falling) {
          y.vy = input.jump ? -6.4 : -4; cue("stomp"); burst(en.x + en.w / 2, en.y, "#ffffff");
          if (en.kind === "walker") { en.state = "squash"; en.timer = 28; }
          else if (en.kind === "rex") {
            // Rex takes two stomps: the first squashes him to half a Rex
            if (en.half) { en.state = "squash"; en.timer = 28; } else { en.half = true; en.y += en.h - 15; en.h = 15; }
          } else if (en.kind === "bomb") { en.state = "fuse"; en.fuse = 150; }
          else if (en.kind === "turtle") {
            en.kind = "shell"; en.state = "idle"; en.y += en.h - 12; en.h = 12; en.w = 14;
          } else { en.state = "idle"; }
        } else if (!(en.state === "slide" && en.grace > 0)) die();
      }
    }
    G.enemies = G.enemies.filter((en) => en.y < ROWS * T + 80 && !(en.state === "squash" && en.timer <= 0));
  }

  function updateEggs() {
    const hw = 8, hh = 10;
    for (const egg of G.eggs) {
      egg.spin++;
      egg.vy += 0.26;
      egg.x += egg.vx;
      if (blocked(egg.x - hw / 2, egg.y - hh / 2, hw, hh)) { egg.x -= egg.vx; egg.bounces = 9; }
      egg.y += egg.vy;
      if (blocked(egg.x - hw / 2, egg.y - hh / 2, hw, hh)) {
        egg.y -= egg.vy;
        if (egg.vy > 0) { egg.vy = -2.8; egg.bounces++; } else egg.vy = 0.5;
      }
      if (egg.x < G.cam - 40 || egg.x > G.cam + viewW + 40 || egg.y > ROWS * T + 20) egg.bounces = 9;
      for (const en of G.enemies) {
        if (en.state === "dead" || en.state === "squash" || en.state === "held") continue;
        if (overlap({ x: egg.x - hw / 2, y: egg.y - hh / 2, w: hw, h: hh }, en)) { kill(en, egg.vx > 0 ? 1 : -1); egg.bounces = 9; }
      }
      if (egg.bounces >= 4) { burst(egg.x, egg.y, "#ffffff"); egg.bounces = 99; }
    }
    G.eggs = G.eggs.filter((egg) => egg.bounces < 99);
  }

  function updateFires() {
    for (const f of G.fires) {
      f.t++;
      f.vy = Math.min(f.vy + 0.2, 3);
      f.x += f.vx;
      if (blocked(f.x - 5, f.y - 5, 10, 10)) { f.t = 999; continue; } // a wall puts it out
      f.y += f.vy;
      if (blocked(f.x - 5, f.y - 5, 10, 10)) { f.y -= f.vy; if (f.vy > 0) f.vy = -2.4; else f.vy = 0.5; } // it bounces along the ground
      for (const en of G.enemies) {
        if (en.state === "dead" || en.state === "held" || (en.state === "squash" && en.timer <= 0)) continue;
        if (overlap({ x: f.x - 6, y: f.y - 6, w: 12, h: 12 }, en)) { if (en.kind === "bomb") explode(en); else kill(en, f.dir); f.t = 999; break; }
      }
      if (f.x < G.cam - 40 || f.x > G.cam + viewW + 40 || f.y > ROWS * T + 20) f.t = 999;
    }
    G.fires = G.fires.filter((f) => f.t < 200);
  }

  function updatePops() {
    for (const p of G.pops) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.kind === "coin" ? 0.18 : 0.12; }
    G.pops = G.pops.filter((p) => p.t < (p.kind === "coin" ? 34 : 18));
    for (const b of G.bumps) b.t++;
    G.bumps = G.bumps.filter((b) => b.t < 10);
  }

  function updateCoins() {
    const y = G.yoshi;
    if (y.dead) return;
    for (const c of G.coins) if (!c.taken && overlap(y, { x: c.x, y: c.y, w: 10, h: 16 })) { c.taken = true; coinGet(c.x, c.y - 8); }
  }

  function update() {
    if (G.state === "title" || G.state === "paused") return;
    G.tick++;
    updateYoshi();
    if (G.shake > 0) G.shake--;
    if (G.state === "play") { updateCoins(); updateItems(); updateEnemies(); updateEggs(); updateFires(); }
    else if (G.state === "win") {
      const y = G.yoshi;
      G.winT++;
      G.flagY = Math.min(GROUND_ROW * T - 20, G.flagY + 1.4);
      y.vy = 0; y.y = Math.min(y.y + 1.6, GROUND_ROW * T - y.h);
      if (G.winT === 150) { hide(); panels.win.hidden = false; panels.win.querySelector<HTMLElement>("a")?.focus(); }
    } else if (G.state === "dead") {
      G.timer++;
      if (G.timer > 110) { hide(); reset(G.tries + 1); }
    }
    updatePops();
    // the camera follows Yoshi, a little ahead of where he is looking
    const y = G.yoshi;
    const want = Math.max(0, Math.min(COLS * T - viewW, y.x + y.w / 2 - viewW / 2 + y.facing * 30));
    G.cam += (want - G.cam) * 0.1;
    input.jumpPressed = false; input.tonguePressed = false; input.eggPressed = false;
  }

  // --- drawing. The camera works in units; every picture lands on whole screen pixels.
  const camPx = () => Math.round(G.cam * S.u);
  const X = (x: number) => Math.round(x * S.u) - camPx();
  const Y = (y: number) => Math.round((y + offsetY) * S.u);
  /** A whole picture with its top-left corner at a point of the level. */
  const at = (img: HTMLImageElement, x: number, y: number, scale: number) => {
    ctx.drawImage(img, 0, 0, img.width, img.height, X(x), Y(y), img.width * scale, img.height * scale);
  };
  /** One frame of the Super Mario World atlas with its top-left corner at a point of the level. */
  const frameAt = (name: string, x: number, y: number) => {
    const f = frames[name];
    if (f) ctx.drawImage(art.smw, f.x, f.y, f.w, f.h, X(x), Y(y), f.w * S.u, f.h * S.u);
  };
  /** The same, in the far distance: it moves with the camera at `speed` times the level's pace. */
  const far = (img: HTMLImageElement, x: number, y: number, scale: number, speed: number) => {
    ctx.drawImage(img, 0, 0, img.width, img.height, Math.round(x * S.u - G.cam * S.u * speed), Y(y), img.width * scale, img.height * scale);
  };
  /** One frame of the Super Mario World atlas, centred on `centre` and standing on `bottom`; `h` squashes it. */
  const sprite = (name: string, centre: number, bottom: number, flip = false, upside = false, h?: number) => {
    const fr = frames[name];
    if (!fr) return;
    const dh = h ?? fr.h;
    ctx.save();
    ctx.translate(X(centre), Y(bottom) - Math.round((dh * S.u) / 2));
    ctx.scale(flip ? -1 : 1, upside ? -1 : 1);
    ctx.drawImage(art.smw, fr.x, fr.y, fr.w, fr.h, -Math.round((fr.w * S.u) / 2), -Math.round((dh * S.u) / 2), fr.w * S.u, dh * S.u);
    ctx.restore();
  };

  /** Lettering from the site's bitmap font; `scale` screen pixels for each pixel of a letter. */
  function text(s: string, px: number, py: number, colour: string, scale: number, shadow?: string) {
    let cx = px;
    for (const ch of s) {
      const rows = glyphs[ch] ?? glyphs["?"];
      for (const [dx, dy, paint] of shadow ? ([[scale, scale, shadow], [0, 0, colour]] as const) : ([[0, 0, colour]] as const)) {
        ctx.fillStyle = paint;
        rows.forEach((bits, row) => { for (let col = 0; col < 8; col++) if (bits & (0x80 >> col)) ctx.fillRect(Math.round(cx + col * scale + dx), Math.round(py + row * scale + dy), scale, scale); });
      }
      cx += 8 * scale;
    }
    return cx - px;
  }

  /** Yoshi: his head tile over his body tile, mirrored when he looks right. */
  function drawYoshi() {
    const y = G.yoshi, p = pose(), u = S.u;
    const mid = p.bodyBottom - 16;
    ctx.save();
    ctx.translate(X(p.cx), Y(mid));
    ctx.scale(y.facing > 0 ? -1 : 1, 1); // when he dies he keeps the jump pose and falls out of the screen
    const tile = (name: string, shift: number, top: number) => {
      const fr = frames[name];
      ctx.drawImage(art.smw, fr.x, fr.y, 16, 16, Math.round((-8 - shift) * u), Math.round(top * u), 16 * u, 16 * u);
    };
    if (p.ducking) {
      // the top of the body slides down over the cut, so the legs stay put and the torso is shorter
      const fr = frames[`body${p.body}`], { from, to } = DUCK_CUT, x = Math.round(-8 * u);
      ctx.drawImage(art.smw, fr.x, fr.y, 16, from, x, (to - from) * u, 16 * u, from * u);
      ctx.drawImage(art.smw, fr.x, fr.y + to, 16, 16 - to, x, to * u, 16 * u, (16 - to) * u);
    } else tile(`body${p.body}`, 0, 0);
    tile(`head${p.head}`, p.neck, p.headTop - mid);
    // Mario sits on the saddle: his idle sprite is 1 unit left of Yoshi's middle and 17 above the top of his body
    // (found by trying positions on the standing Yoshi); the other poses are placed by how far they sit from
    // the idle one inside their cells, so they all line up. He sinks with the body when Yoshi ducks.
    const idle = frames.marioIdle, m = frames[p.rider];
    if (idle && m) {
      const sit = p.ducking ? DUCK_CUT.to - DUCK_CUT.from : 0;
      ctx.drawImage(art.smw, m.x, m.y, m.w, m.h, Math.round((-1 + (m.ox ?? 0) - (idle.ox ?? 0)) * u), Math.round((-17 + (m.oy ?? 0) - (idle.oy ?? 0) + sit) * u), m.w * u, m.h * u);
    }
    if (G.power?.kind === "wings") {
      // the blue shell's wing on his back (the back is to the right while his sprites look left); it flaps in the air
      const w = frames[!y.ground || y.fluttering ? (Math.floor(y.anim / 4) % 2 ? "wingUp" : "wingDown") : "wingUp"];
      if (w) ctx.drawImage(art.smw, w.x, w.y, 16, 16, Math.round(4 * u), Math.round(-9 * u), 16 * u, 16 * u);
    }
    ctx.restore();
  }

  function render() {
    const u = S.u;
    const groundY = GROUND_ROW * T;
    ctx.fillStyle = "#5c94fc";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    if (G.shake > 0) ctx.translate(Math.round(Math.sin(G.tick * 2.3) * u * 0.8), Math.round(Math.cos(G.tick * 3.1) * u * Math.min(G.shake, 6) * 0.4));

    // far scenery: the title screen's clouds, hills and bushes, at the same sizes
    for (const [x, y, name] of clouds) {
      far(art[name], x + Math.sin(G.tick / 500 + x) * 4, y, S.eu, 0.25);
    }
    for (let i = 0; i < 8; i++) {
      far(art.hill, i * 330 - 40, groundY - art.hill.height + 2, u, 0.55);
      far(art.hillSmall, i * 330 + 150, groundY - art.hillSmall.height + 2, u, 0.55);
    }
    for (const [x, name] of bushes) at(art[name], x, groundY - art[name].height + 1, u);

    // the sign
    const big = text("404", X(44), Y(groundY - 132), "#ffffff", u * 2, "#9c4a00");
    void big;
    text(words.sign, X(48), Y(groundY - 108), "#ffffff", Math.max(2, Math.round(u / 2)), "#000000");

    // prizes, behind the blocks they come out of
    for (const it of G.items) sprite(it.kind === "flower" ? `flower${Math.floor(it.t / 10) % 2}` : it.kind, it.x + it.w / 2, it.y + it.h);

    // tiles
    const c0 = Math.max(0, Math.floor(G.cam / T) - 1), c1 = Math.min(COLS - 1, Math.floor((G.cam + viewW) / T) + 1);
    for (let c = c0; c <= c1; c++) {
      for (let r = 0; r < ROWS; r++) {
        const ch = grid[r][c];
        if (ch === "." || ch === "p" || ch === "S") continue;
        let lift = 0;
        const bump = G.bumps.find((b) => b.c === c && b.r === r);
        if (bump) lift = [0, 3, 5, 6, 6, 5, 4, 3, 1, 0][bump.t] ?? 0;
        if (ch === "?") frameAt(`qblock${Math.floor(performance.now() / 160) % 4}`, c * T, r * T - lift); // the lucky block flashes, 160 ms a frame
        else if (ch === "U") frameAt("emptyBlock", c * T, r * T - lift);
        else at(ch === "#" ? art.ground : art.brick, c * T, r * T - lift, u);
      }
    }
    // Piranha Plants are drawn before their pipes, so they come up out of them
    for (const en of G.enemies) if (en.kind === "plant" && en.state !== "dead" && en.h > 0) sprite(`piranha${Math.floor(G.tick / 14) % 2}`, en.x + en.w / 2, en.y + 24);
    for (const p of pipes) {
      const top = (GROUND_ROW - p.h) * T;
      at(art.lip, p.c * T, top, u);
      for (let y = top + art.lip.height; y < groundY; y += art.shaft.height) at(art.shaft, p.c * T, y, u);
    }

    // coins
    for (const c of G.coins) if (!c.taken) frameAt(`coin${Math.floor(performance.now() / 100) % 4}`, c.x - 1, c.y);

    // the flag
    ctx.fillStyle = "#e4e8f0"; ctx.fillRect(X(POLE_X), Y(POLE_TOP), 2 * u, (groundY - POLE_TOP) * u);
    ctx.fillStyle = "#000"; ctx.fillRect(X(POLE_X) - u, Y(POLE_TOP), 4 * u, u); ctx.fillRect(X(POLE_X) - u, Y(groundY) - u, 4 * u, u);
    ctx.fillStyle = "#fcd34d"; ctx.fillRect(X(POLE_X) - 2 * u, Y(POLE_TOP) - 4 * u, 6 * u, 5 * u);
    at(art.flag, POLE_X + 2, G.flagY, u);

    // enemies
    // the Koopa colours are named redKoopa0, yellowShell, blueSpin2 and so on; green has the plain names
    const named = (colour: Colour, base: string) => (colour === "green" ? base : colour + base[0].toUpperCase() + base.slice(1));
    for (const en of G.enemies) {
      const centre = en.x + en.w / 2, bottom = en.y + en.h;
      const dead = en.state === "dead";
      if (en.kind === "plant") { if (dead) sprite("piranha0", centre, en.y + 24, false, true); continue; }
      if (en.kind === "walker") {
        if (en.state === "squash") sprite("goomba2", centre, bottom, false, false, 7);
        else sprite(`goomba${Math.floor(en.anim / 10) % 2}`, centre, bottom, en.dir > 0, dead);
      } else if (en.kind === "turtle") sprite(named(en.colour, `koopa${Math.floor(en.anim / 12) % 2}`), centre, bottom, en.dir > 0, dead);
      else if (en.kind === "rex") {
        const step = Math.floor(en.anim / (en.half ? 7 : 12)) % 2;
        sprite(en.state === "squash" ? "rexFlat" : en.half ? `rexHalf${step}` : `rex${step}`, centre, bottom, en.dir > 0, dead);
      } else if (en.kind === "bomb") {
        // once stomped, the fuse is lit: it blinks, faster and faster
        const blink = en.state === "fuse" && Math.floor(en.anim / (en.fuse < 40 ? 3 : 6)) % 2 === 1;
        sprite(blink ? "bombBlink0" : `bomb${en.state === "fuse" ? 0 : Math.floor(en.anim / 10) % 2}`, centre, bottom, en.dir > 0, dead);
      } else sprite(en.state === "slide" ? named(en.colour, `spin${Math.floor(en.anim / 3) % 4}`) : named(en.colour, "shell"), centre, bottom, false, dead);
    }

    // the eggs that follow Yoshi
    const y = G.yoshi;
    if (!y.dead) for (let n = 0; n < G.carried; n++) {
      const spot = G.trail[G.trail.length - 1 - (n + 1) * 6];
      if (spot) sprite("egg", spot.x, spot.y);
    }

    // his tongue, then Yoshi
    if (y.tongue && y.tongue.len > 0) {
      const m = mouth();
      const dir = y.tongue.dir, len = y.tongue.len;
      const x0 = dir > 0 ? m.x : m.x - len;
      // a flat red line with an outline, and a rounder orange tip
      ctx.fillStyle = "#000"; ctx.fillRect(X(x0), Y(m.y - 2), Math.round(len * u), 4 * u);
      ctx.fillStyle = "#e83820"; ctx.fillRect(X(x0), Y(m.y - 1), Math.round(len * u), 2 * u);
      const tipX = m.x + dir * len;
      ctx.fillStyle = "#000"; ctx.fillRect(X(tipX) - 3 * u, Y(m.y) - 3 * u, 6 * u, 6 * u);
      ctx.fillStyle = "#f8a020"; ctx.fillRect(X(tipX) - 2 * u, Y(m.y) - 2 * u, 4 * u, 4 * u);
    }
    drawYoshi();

    // his fireballs, thrown eggs, coins and sparks
    for (const f of G.fires) sprite(`yfire${Math.floor(f.t / 4) % 2}`, f.x, f.y + 8, f.dir > 0);
    for (const egg of G.eggs) sprite("egg", egg.x, egg.y + 8, Math.floor(egg.spin / 6) % 2 === 1);
    for (const p of G.pops) {
      if (p.kind === "coin") frameAt(`popCoin${Math.floor(p.t / 5) % 4}`, p.x, p.y);
      else { ctx.fillStyle = p.colour ?? "#fff"; ctx.fillRect(X(p.x), Y(p.y), 2 * u, 2 * u); }
    }

    ctx.restore();

    // the scoreboard, in screen pixels
    const hs = canvas.width < 500 ? 2 : 3;
    const pad = 12;
    const coinsText = `${words.coins} ${String(G.collected).padStart(2, "0")}`;
    const eggsText = `${words.eggs} ${G.carried}`;
    const triesText = `${words.tries} ${G.tries}`;
    const wide = (s: string) => s.length * 8 * hs;
    const gap = 16 * hs;
    text(coinsText, pad, pad, "#ffffff", hs, "#000000");
    const roomy = pad + wide(coinsText) + gap + wide(eggsText) + gap + wide(triesText) + pad <= canvas.width;
    // eggs in the middle when there is room, otherwise right after the coins and the try on a second line
    text(eggsText, roomy ? Math.round((canvas.width - wide(eggsText)) / 2) : pad + wide(coinsText) + gap, pad, "#ffffff", hs, "#000000");
    text(triesText, canvas.width - pad - wide(triesText), roomy ? pad : pad + 10 * hs, "#ffffff", hs, "#000000");
    // the power he has: fire and quakes count what is left, wings count seconds
    if (G.power) {
      const left = G.power.kind === "wings" ? Math.ceil(G.power.t / 60) : G.power.charges;
      text(`${words.powers[G.power.kind]} ${left}`, pad, pad + 10 * hs, "#fcd34d", hs, "#000000");
    }
  }

  // For testing in the dev server only; the build drops this.
  if (import.meta.env.DEV) (window as unknown as { __yg?: unknown }).__yg = {
    world: () => G, grid, begin,
    // runs `n` game steps right now and draws, so a test does not depend on how fast the page is drawing
    step: (n = 1) => { for (let i = 0; i < n; i++) update(); render(); },
    // presses and releases keys for a test (the same way the keyboard does)
    keys: (names: Key[], on: boolean) => { for (const name of names) { if (on) press(name); else release(name); } },
  };

  // --- the loop: fixed 60 steps a second, drawing as often as the screen does
  let last = performance.now();
  let carry = 0;
  function frame(now: number) {
    carry += Math.min(100, now - last);
    last = now;
    while (carry >= 1000 / 60) { update(); carry -= 1000 / 60; }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
