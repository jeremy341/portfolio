import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// The enemies and props of the 404 platformer, drawn from shapes (Yoshi himself is the site's own sprite). Every body part is a filled shape with a
// one-pixel dark outline, painted back to front, so all the frames share the same look.
//   node tools/make-game-sprites.mjs

const out = fileURLToPath(new URL("../public/jerrys-world/game/", import.meta.url));
mkdirSync(out, { recursive: true });

const C = {
  K: [14, 43, 18], G: [92, 203, 60], H: [166, 238, 124], S: [74, 178, 48], W: [255, 255, 255], P: [16, 19, 26],
  R: [242, 72, 59], r: [181, 42, 34], O: [240, 140, 30], o: [180, 96, 14], B: [156, 74, 0], T: [247, 214, 168], D: [92, 44, 0],
  N: [128, 66, 10], L: [196, 120, 40], Y: [252, 211, 61], X: [58, 26, 0], E: [228, 232, 240], Z: [120, 126, 140],
};

class Sprite {
  constructor(w, h, oy = 0) {
    this.w = w; this.h = h; this.oy = oy; // oy: rows of headroom, so shapes can be drawn from y = 0
    this.px = new Array(w * h).fill(null);
  }
  set(x, y, colour) {
    x = Math.round(x); y = Math.round(y) + this.oy;
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = colour;
  }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.px[y * this.w + x] !== null; }
  // Paint a shape (a function (x, y) -> boolean) with an outline around it.
  part(inside, colour, { outline = true, under = null } = {}) {
    const mask = new Set();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (inside(x + 0.5, y + 0.5 - this.oy)) mask.add(y * this.w + x);
    if (outline) {
      for (const at of mask) {
        const x = at % this.w, y = Math.floor(at / this.w);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < this.w && ny < this.h && !mask.has(ny * this.w + nx)) this.px[ny * this.w + nx] = C.K;
        }
      }
    }
    for (const at of mask) this.px[at] = colour;
    return this;
  }
  dot(x, y, colour) { this.set(x, y, colour); return this; }
  toBuffer() {
    const data = Buffer.alloc(this.w * this.h * 4);
    this.px.forEach((c, i) => { if (c) data.set([...c, 255], i * 4); });
    return data;
  }
}

const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
const union = (...shapes) => (x, y) => shapes.some((s) => s(x, y));

// --- The little brown walker: a mushroom with a temper, 16 x 16 --------------------------------
function walker(frame) {
  const s = new Sprite(16, 16);
  if (frame === "squash") {
    s.part(union(ellipse(8, 12.5, 7.4, 3), rect(3, 12, 13, 15)), C.N);
    s.part(rect(3, 13.5, 13, 15), C.T, { outline: false });
    s.dot(5, 12, C.W).dot(6, 12, C.W).dot(10, 12, C.W).dot(11, 12, C.W);
    s.dot(6, 12, C.P).dot(10, 12, C.P);
    return s;
  }
  const step = frame === "walk1";
  // feet
  s.part(ellipse(4.2 + (step ? 1.5 : 0), 14, 2.6, 1.6), C.D);
  s.part(ellipse(11.8 - (step ? 1.5 : 0), 14, 2.6, 1.6), C.D);
  // pale body under the cap
  s.part(ellipse(8, 11, 4.4, 3.2), C.T);
  // the cap
  s.part(union(ellipse(8, 6.4, 7.4, 5.6), rect(1, 6, 15, 9)), C.N);
  s.part(rect(1.5, 8.4, 14.5, 9.6), C.L, { outline: false });
  // light spots on the cap
  s.dot(4, 4, C.L).dot(5, 4, C.L).dot(11, 3, C.L).dot(12, 4, C.L).dot(8, 2, C.L);
  // angry eyes
  s.part(rect(4, 6.5, 7.2, 9.5), C.W, { outline: false });
  s.part(rect(8.8, 6.5, 12, 9.5), C.W, { outline: false });
  s.dot(6, 8, C.P).dot(6, 7, C.P).dot(9, 8, C.P).dot(9, 7, C.P);
  // brows, slanting down to the middle
  s.dot(4, 5.5, C.K).dot(5, 6, C.K).dot(6, 6, C.K).dot(7, 6.5, C.K);
  s.dot(12, 5.5, C.K).dot(11, 6, C.K).dot(10, 6, C.K).dot(9, 6.5, C.K);
  // fangs
  s.dot(6, 10.5, C.W).dot(10, 10.5, C.W);
  return s;
}

// --- The turtle, 16 x 24 walking and 16 x 16 as a shell ---------------------------------------
function turtle(frame) {
  const s = new Sprite(16, 24);
  const step = frame === "walk1";
  // feet
  s.part(ellipse(5 + (step ? 1 : 0), 22.5, 2.6, 1.4), C.O);
  s.part(ellipse(11 - (step ? 1 : 0), 22.5, 2.6, 1.4), C.O);
  // tail and belly
  s.part(rect(2, 18, 14, 22), C.T);
  // head and neck, looking right
  s.part(union(ellipse(11.5, 6.5, 3.4, 3.6), rect(9.5, 8, 13.5, 15)), C.T);
  s.part(ellipse(13.5, 6.2, 2.6, 2.2), C.T, { outline: false });
  s.dot(12, 5, C.W).dot(13, 5, C.W).dot(13, 5, C.P).dot(13.5, 7, C.K);
  s.dot(11, 3, C.Y).dot(10, 4, C.Y);
  // shell
  s.part(union(ellipse(8, 14.5, 6.6, 5.4), rect(1.4, 14, 14.6, 18.6)), C.G);
  s.part(rect(1.6, 17.4, 14.4, 19.2), C.E, { outline: false });
  for (const [x, y] of [[5, 11], [8, 12], [11, 11], [4, 15], [8, 15], [12, 15]]) s.dot(x, y, C.H).dot(x + 1, y, C.S);
  return s;
}

function shell(frame) {
  const s = new Sprite(16, 16);
  const f = frame === "shell1" ? 1 : frame === "shell2" ? 2 : 0;
  s.part(union(ellipse(8, 8, 6.8, 6), rect(1.2, 8, 14.8, 11)), C.G);
  s.part(rect(1.6, 10, 14.4, 12), C.E, { outline: false });
  for (const [x, y] of [[4, 5], [8, 4], [12, 5], [6, 8], [10, 8]]) s.dot(x + (f === 1 ? 1 : f === 2 ? -1 : 0), y, C.H).dot(x + (f === 1 ? 2 : f === 2 ? 0 : 1), y, C.S);
  return s;
}

function egg(frame) {
  const s = new Sprite(8, 10);
  s.part(ellipse(4, 5.4, 3, 4), C.W);
  const spots = frame ? [[3, 3], [5, 6]] : [[4, 3], [3, 6], [5, 5]];
  for (const [x, y] of spots) s.dot(x, y, C.G);
  return s;
}

function usedBlock() {
  const s = new Sprite(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) s.set(x, y, C.o);
  for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) s.set(x, y, C.B);
  for (let i = 1; i < 15; i++) { s.set(i, 1, C.L); s.set(1, i, C.L); s.set(i, 14, C.D); s.set(14, i, C.D); }
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) s.set(x, y, C.D);
  return s;
}

function flag() {
  const s = new Sprite(16, 16);
  // a triangular pennant with a little egg on it
  for (let y = 0; y < 14; y++) {
    const w = 15 - Math.abs(y - 6.5) * 1.8;
    for (let x = 0; x < w; x++) s.set(x, y + 1, y % 2 === 0 && x === 0 ? C.K : C.W);
  }
  s.part((x, y) => ((x - 7) / 3) ** 2 + ((y - 7.5) / 3.4) ** 2 <= 1, C.G, { outline: false });
  s.dot(6, 6, C.W).dot(8, 8, C.W);
  return s;
}

async function save(name, sprites, scale = 1) {
  const w = sprites[0].w, h = sprites[0].h;
  const sheet = Buffer.alloc(w * sprites.length * h * 4);
  sprites.forEach((sp, i) => {
    const data = sp.toBuffer();
    for (let y = 0; y < h; y++) data.copy(sheet, (y * w * sprites.length + i * w) * 4, y * w * 4, (y * w + w) * 4);
  });
  await sharp(sheet, { raw: { width: w * sprites.length, height: h, channels: 4 } }).png().toFile(out + name + ".png");
  // PREVIEW_DIR=some/folder node tools/make-game-sprites.mjs also writes enlarged previews there
  if (scale > 1 && process.env.PREVIEW_DIR) {
    mkdirSync(process.env.PREVIEW_DIR, { recursive: true });
    await sharp(sheet, { raw: { width: w * sprites.length, height: h, channels: 4 } })
      .resize(w * sprites.length * scale, h * scale, { kernel: "nearest" }).flatten({ background: "#5c94fc" })
      .png().toFile(process.env.PREVIEW_DIR + "/preview-" + name + ".png");
  }
  console.log("wrote", name + ".png", w * sprites.length + "x" + h);
}

await save("walker", ["walk0", "walk1", "squash"].map(walker), 8);
await save("turtle", ["walk0", "walk1"].map(turtle), 8);
await save("shell", ["shell0", "shell1", "shell2"].map(shell), 8);
await save("egg", [egg(0), egg(1)], 8);
await save("block-used", [usedBlock()], 8);
await save("flag", [flag()], 8);
