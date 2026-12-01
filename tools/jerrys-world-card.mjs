import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The share card for Jerry's World pages: Yoshi on the grass next to a wooden sign that carries
// the page title, drawn on a 200x105 pixel grid and enlarged six times with no smoothing, so it
// keeps the hard edges of the sprites on the site. The lettering comes from the same bitmap font
// as the site's own pixel text (tools/pixel-font-glyphs.json).

const W = 200;
const H = 105;
const SCALE = 6;
const GROUND_Y = 89;

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const glyphs = JSON.parse(readFileSync(here("./pixel-font-glyphs.json"), "utf8"));
const asset = (name) => here(`../public/jerrys-world/${name}`);

const SKY = [0x5c, 0x94, 0xfc];
const BLACK = [0, 0, 0];
const WOOD = [0x9c, 0x4a, 0x00];
const WOOD_LIGHT = [0xc0, 0x6a, 0x14];
const WOOD_DARK = [0x6b, 0x30, 0x00];
const CREAM = [0xff, 0xd9, 0xc9];
const GOLD = [0xff, 0xd2, 0x3c];
const SHADOW = [0x3a, 0x1a, 0x00];

function canvas() {
  const data = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) data.set([...SKY, 255], i * 4);
  return data;
}

function dot(data, x, y, color) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  data.set([...color, 255], (y * W + x) * 4);
}

function rect(data, x, y, w, h, color) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(data, x + i, y + j, color);
}

/** Draws a sprite (raw RGBA) at x, y; fully transparent pixels leave the background alone. */
function blit(data, sprite, x, y) {
  for (let j = 0; j < sprite.height; j++) {
    for (let i = 0; i < sprite.width; i++) {
      const at = (j * sprite.width + i) * 4;
      if (sprite.data[at + 3] < 128) continue;
      dot(data, x + i, y + j, [sprite.data[at], sprite.data[at + 1], sprite.data[at + 2]]);
    }
  }
}

function glyphAt(data, char, x, y, color) {
  const rows = glyphs[char] ?? glyphs["?"];
  rows.forEach((bits, row) => {
    for (let col = 0; col < 8; col++) if (bits & (0x80 >> col)) dot(data, x + col, y + row, color);
  });
}

/** One line of lettering with a dark drop shadow, centred on `centre`. */
function line(data, text, centre, y, color) {
  const x = Math.round(centre - (text.length * 8) / 2);
  [...text].forEach((char, i) => glyphAt(data, char, x + i * 8 + 1, y + 1, SHADOW));
  [...text].forEach((char, i) => glyphAt(data, char, x + i * 8, y, color));
}

function wrap(text, maxChars, maxLines) {
  const lines = [];
  let current = "";
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    if (!current) current = word;
    else if ((current + " " + word).length <= maxChars) current += " " + word;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  const kept = lines.slice(0, maxLines).map((text) => (text.length > maxChars ? text.slice(0, maxChars - 1) + "…" : text));
  if (lines.length > maxLines) kept[maxLines - 1] = kept[maxLines - 1].replace(/.?$/, "…");
  return kept;
}

async function sprite(sharp, name, region) {
  let image = sharp(asset(name)).ensureAlpha();
  if (region) image = image.extract(region);
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

/** A 1200x630 PNG. `tag` is the small gold line (the world's name), `title` the page. */
export async function jerrysWorldCard(sharp, { title, tag }) {
  const data = canvas();
  const s = (name, region) => sprite(sharp, name, region);
  const [cloudBig, cloudSmall, cloudTiny, hillBig, hillSmall, bushBig, pipe, ground, yoshi, block, brick, coin] = await Promise.all([
    s("scene/cloud-big.png"), s("scene/cloud-small.png"), s("scene/cloud-tiny.png"), s("scene/hill-big.png"), s("scene/hill-small.png"),
    s("scene/bush-big.png"), s("scene/pipe.png"), s("levels/ground.png"), s("yoshi.png"), s("scene/block-question.png"), s("scene/block-brick.png"),
    s("scene/coin.png", { left: 0, top: 0, width: 10, height: 16 }),
  ]);

  blit(data, cloudBig, 8, 5);
  blit(data, cloudTiny, 108, 70);
  blit(data, cloudSmall, 92, 48);
  blit(data, hillBig, -22, GROUND_Y - hillBig.height);
  blit(data, bushBig, 56, GROUND_Y - bushBig.height);
  blit(data, pipe, 166, GROUND_Y - pipe.height);
  // A row of blocks with a coin above it, clear of everything else.
  blit(data, brick, 108, 62);
  blit(data, block, 124, 62);
  blit(data, brick, 140, 62);
  blit(data, coin, 127, 45);
  for (let x = 0; x < W; x += ground.width) for (let y = GROUND_Y; y < H; y += ground.height) blit(data, ground, x, y);
  blit(data, yoshi, 8, GROUND_Y - yoshi.height);

  // The sign, with a small point toward Yoshi like the speech bubble on the About page.
  const lines = wrap(title, 15, 2);
  const rows = lines.length + 1;
  const sx = 62;
  const sy = 8;
  const sw = 132;
  const sh = rows * 11 - 3 + 14;
  rect(data, sx - 1, sy - 1, sw + 2, sh + 2, BLACK);
  rect(data, sx, sy, sw, sh, WOOD);
  rect(data, sx, sy, sw, 1, WOOD_LIGHT);
  rect(data, sx, sy, 1, sh, WOOD_LIGHT);
  rect(data, sx, sy + sh - 1, sw, 1, WOOD_DARK);
  rect(data, sx + sw - 1, sy, 1, sh, WOOD_DARK);
  for (const [px, py] of [[3, 3], [sw - 4, 3], [3, sh - 4], [sw - 4, sh - 4]]) dot(data, sx + px, sy + py, CREAM);
  for (let i = 0; i < 4; i++) rect(data, sx - 2 - i, 34 + i, 1, 7 - i * 2, BLACK);
  for (let i = 0; i < 3; i++) rect(data, sx - 1 - i, 35 + i, 1, 5 - i * 2, WOOD);

  const centre = sx + sw / 2;
  line(data, tag, centre, sy + 7, GOLD);
  lines.forEach((text, i) => line(data, text, centre, sy + 7 + (i + 1) * 11, CREAM));

  return sharp(data, { raw: { width: W, height: H, channels: 4 } })
    .resize(W * SCALE, H * SCALE, { kernel: "nearest" })
    .png()
    .toBuffer();
}
