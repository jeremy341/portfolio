import { mkdirSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Cuts the Super Mario World frames the 404 game uses out of the sheets in tools/smw-source/ and packs
// them into one transparent atlas with a frame list. Neither the sheets nor the atlas are committed
// (they are Nintendo's), so the game only starts when public/jerrys-world/smw/ exists.
//   node tools/make-smw-atlas.mjs

const source = (name) => fileURLToPath(new URL(`./smw-source/${name}`, import.meta.url));
const outDir = fileURLToPath(new URL("../public/jerrys-world/smw/", import.meta.url));
for (const name of ["yoshi.png", "goomba.png", "koopa.png", "egg.png", "mario.png", "rex.png", "plants.png", "yfire.png", "wings.png", "flower.png", "feather.png", "qblock.png", "emptyblock.png", "coin.png", "popcoin.png"]) {
  if (!existsSync(source(name))) { console.log(`tools/smw-source/${name} is missing: skipping the atlas.`); process.exit(0); }
}

// [name, sheet, x, y, w, h]. Yoshi is a 16 x 16 head on a 16 x 16 body, 17 pixels apart on his sheet.
const frames = [
  ...Array.from({ length: 6 }, (_, i) => [`head${i}`, "yoshi.png", i * 17, 0, 16, 16]),
  ...Array.from({ length: 8 }, (_, i) => [`body${i}`, "yoshi.png", i * 17, 17, 16, 16]),
  ["egg", "egg.png", 0, 0, 14, 16],
  ...Array.from({ length: 4 }, (_, i) => [`goomba${i}`, "goomba.png", 11 + 24 * i, 18, 16, 16]),
  ["koopa0", "koopa.png", 128, 144, 16, 32],
  ["koopa1", "koopa.png", 144, 144, 16, 32],
  ["koopaTurn", "koopa.png", 128, 176, 16, 32],
  ["shell", "koopa.png", 128, 208, 16, 16],
  ...Array.from({ length: 4 }, (_, i) => [`spin${i}`, "koopa.png", 128 + 16 * i, 256, 16, 16]),
  ["flat", "koopa.png", 128, 472, 16, 8],
  // the other Koopa colours sit in the same places, 96 pixels apart: red 32, yellow 224, blue 320
  ...[["red", 32], ["yellow", 224], ["blue", 320]].flatMap(([colour, x]) => [
    [`${colour}Koopa0`, "koopa.png", x, 144, 16, 32],
    [`${colour}Koopa1`, "koopa.png", x + 16, 144, 16, 32],
    [`${colour}Shell`, "koopa.png", x, 208, 16, 16],
    ...Array.from({ length: 4 }, (_, i) => [`${colour}Spin${i}`, "koopa.png", x + 16 * i, 256, 16, 16]),
  ]),
  // Bob-omb: walking, and blinking (the fuse is lit)
  ["bomb0", "goomba.png", 11, 82, 16, 16],
  ["bomb1", "goomba.png", 35, 82, 16, 16],
  ["bombBlink0", "goomba.png", 11, 114, 16, 16],
  ["bombBlink1", "goomba.png", 35, 114, 16, 16],
  // Rex: two walking frames, squashed once (two frames), flat. The rectangles are loose and trimmed to the sprite.
  ["rex0", "rex.png", 8, 22, 25, 34, "trim"],
  ["rex1", "rex.png", 34, 21, 23, 35, "trim"],
  ["rexHalf0", "rex.png", 86, 37, 19, 19, "trim"],
  ["rexHalf1", "rex.png", 108, 37, 19, 19, "trim"],
  ["rexFlat", "rex.png", 131, 45, 19, 11, "trim"],
  // the jumping Piranha Plant
  ["piranha0", "plants.png", 8, 24, 16, 24],
  ["piranha1", "plants.png", 32, 24, 16, 24],
  // Yoshi's fire, and his wings (the right wing of the pair, whose feathers sweep backwards, up and flapped down)
  ["yfire0", "yfire.png", 0, 0, 16, 16],
  ["yfire1", "yfire.png", 0, 16, 16, 16],
  ["wingUp", "wings.png", 16, 0, 16, 16],
  ["wingDown", "wings.png", 16, 16, 16, 16],
  // what the lucky blocks hold: a Fire Flower (two frames) and a Feather
  ["flower0", "flower.png", 0, 0, 16, 16],
  ["flower1", "flower.png", 0, 16, 16, 16],
  ["feather", "feather.png", 0, 0, 16, 16],
  // the lucky block (four frames, 160 ms each), the spent block, the coin that stands in the level (12 wide) and the
  // spinning coin that pops out of a block (10 wide)
  ...Array.from({ length: 4 }, (_, i) => [`qblock${i}`, "qblock.png", 0, i * 16, 16, 16]),
  ["emptyBlock", "emptyblock.png", 0, 0, 16, 16],
  ...Array.from({ length: 4 }, (_, i) => [`coin${i}`, "coin.png", 0, i * 16, 12, 16]),
  ...Array.from({ length: 4 }, (_, i) => [`popCoin${i}`, "popcoin.png", 0, i * 16, 10, 16]),
];
// Mario riding Yoshi (Super Mario row of his sheet): 48 x 48 cells with the sprite somewhere inside. The frame is the
// sprite's own bounding box, and `ox, oy` say where that box sits in its cell, so every pose lines up with the idle one.
const mario = [
  ["marioIdle", 496], ["marioEat1", 552], ["marioEat2", 602], ["marioTurn", 658], ["marioWin", 770],
].map(([name, x]) => [name, "mario.png", x, 814, 48, 48]);

const SHEET_W = 256, ROW_H = 40;
const sheets = {};
const empty = ([r, g, b, a]) => a < 128 || (r === 96 && g === 208 && b === 224) || (r === 0 && g === 192 && b === 192) || (r === 0 && g === 158 && b === 0);
// the teal cells of the Mario sheet have no red in them; his outlines are black, so only teal counts as empty
const marioEmpty = ([r, g, b, a]) => a < 128 || (r < 40 && (g > 90 || b > 90));

const pieces = []; // [name, width, height, rgba, extra]
for (const [name, sheet, sx, sy, w, h, trimFlag] of [...frames, ...mario]) {
  sheets[sheet] ??= await sharp(source(sheet)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { data, info } = sheets[sheet];
  const isEmpty = sheet === "mario.png" ? marioEmpty : empty;
  const pixel = (x, y) => { const i = ((sy + y) * info.width + (sx + x)) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]]; };
  let x0 = 0, y0 = 0, fw = w, fh = h;
  if (sheet === "mario.png" || trimFlag) { // trim to the sprite
    let x1 = -1, y1 = -1; x0 = w; y0 = h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!isEmpty(pixel(x, y))) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    fw = x1 - x0 + 1; fh = y1 - y0 + 1;
  }
  const rgba = Buffer.alloc(fw * fh * 4);
  let bottom = -1; // the last row with anything in it, so Yoshi's feet can be put on the ground
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    const px = pixel(x0 + x, y0 + y);
    if (isEmpty(px)) continue;
    const o = (y * fw + x) * 4;
    rgba[o] = px[0]; rgba[o + 1] = px[1]; rgba[o + 2] = px[2]; rgba[o + 3] = 255;
    bottom = Math.max(bottom, y);
  }
  pieces.push([name, fw, fh, rgba, sheet === "mario.png" || trimFlag ? { ox: x0, oy: y0, feet: bottom + 1 } : { feet: bottom + 1 }]);
}

// pack left to right in rows of ROW_H
const list = {};
let cx = 0, cy = 0;
for (const [name, w, h, , extra] of pieces) {
  if (cx + w > SHEET_W) { cx = 0; cy += ROW_H; }
  list[name] = { x: cx, y: cy, w, h, ...extra };
  cx += w;
}
const height = cy + ROW_H;
const atlas = Buffer.alloc(SHEET_W * height * 4);
for (const [name, w, h, rgba] of pieces) {
  const f = list[name];
  for (let y = 0; y < h; y++) rgba.copy(atlas, ((f.y + y) * SHEET_W + f.x) * 4, y * w * 4, (y + 1) * w * 4);
}

mkdirSync(outDir, { recursive: true });
await sharp(atlas, { raw: { width: SHEET_W, height, channels: 4 } }).png().toFile(`${outDir}atlas.png`);
writeFileSync(`${outDir}atlas.json`, JSON.stringify(list));
// Remove the isolated black marks on the two side-facing home-screen block frames.
// Keep the game atlas unchanged; it uses the source frames separately.
const block = await sharp(source("qblock.png")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
if (block.info.width === 16 && block.info.height === 64) {
  for (const [frame, x, sampleX] of [[1, 5, 6], [3, 10, 9]]) {
    for (let y = 5; y <= 8; y++) {
      const offset = ((frame * 16 + y) * 16 + x) * 4;
      const sample = ((frame * 16 + y) * 16 + sampleX) * 4;
      block.data.copy(block.data, offset, sample, sample + 4);
    }
  }
}
await sharp(block.data, { raw: block.info }).png().toFile(`${outDir}qblock.png`);
for (const name of ["emptyblock.png", "coin.png", "popcoin.png"]) copyFileSync(source(name), `${outDir}${name}`);
console.log(`wrote ${pieces.length} frames to public/jerrys-world/smw/ (${SHEET_W} x ${height})`);
console.log(Object.entries(list).filter(([n]) => n.startsWith("mario")).map(([n, f]) => `${n}: ${f.w}x${f.h} at ${f.ox},${f.oy}`).join("\n"));
